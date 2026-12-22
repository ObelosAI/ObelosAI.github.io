// Shows a shared collection (/c/<id>) or product (/p/<id>) without the app.
(function () {
  var match = location.pathname.match(/^\/(c|p)\/([0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12})\/?$/);
  if (!match) return;
  var kind = match[1], id = match[2].toLowerCase(), appLink = "malldrop://" + kind + "/" + id;
  var API = "https://cbicbklhxglayyegbyuf.supabase.co/rest/v1/rpc/get_public_share";
  var KEY = "sb_publishable_8q6bo9dwdZUNcLH4E5HTdw_TlJs9F0d"; // public by design

  // Launch day: put the App Store link here. The badge becomes a link and the
  // popup offers the download instead of saying "coming soon".
  var APP_STORE = "";

  // Builds an element. Text is always set as text, so shared names and notes can't add code.
  function el(tag, props, children) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (props[k] == null) return;
      if (k === "text") node.textContent = props[k];
      else if (k === "class") node.className = props[k];
      else node.setAttribute(k, props[k]);
    });
    (children || []).forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }
  function webLink(value, secureOnly) {
    try {
      var url = new URL(value);
      if (secureOnly && url.protocol === "http:") url.protocol = "https:";
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
    } catch (e) { return null; }
  }
  function money(item) {
    if (item.price == null || !(Number(item.price) > 0)) return null;
    var n = Number(item.price), whole = n % 1 === 0;
    try {
      return new Intl.NumberFormat("en-US", { style: "currency", currency: item.currency || "USD",
        minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(n);
    } catch (e) { return "$" + n.toFixed(whole ? 0 : 2); }
  }
  function title(item) { return item.title || "Untitled product"; }
  function photo(item) {
    var box = el("div", { class: "pic" }), src = webLink(item.image_url, true);
    var blank = function () { box.textContent = ""; box.appendChild(el("span", { text: item.brand || title(item) })); };
    if (!src) { blank(); return box; }
    var img = el("img", { src: src, alt: title(item), width: 600, height: 600 });
    img.onerror = blank;
    box.appendChild(img);
    return box;
  }
  function storeLink(item, props, children) {
    var url = webLink(item.url);
    if (!url) return el("div", props, children);
    props.href = url; props.target = "_blank"; props.rel = "noopener noreferrer nofollow";
    return el("a", props, children);
  }

  function header(withApp, extra) {
    return el("header", {}, [el("div", { class: "awn" }), el("div", { class: "wrap" }, [
      el("div", { class: "nav" }, [
        el("a", { class: "brand", href: "/" }, [el("img", { src: "/assets/icon.png", alt: "" }), el("span", { text: "MallDrop" })]),
        withApp ? el("a", { class: "open", href: appLink, text: "Open in app" }) : null
      ]), extra])]);
  }
  function show(name, parts) {
    document.title = name + " | MallDrop";
    document.body.className = "shared";
    var page = el("div", { class: "page" }, parts.concat([
      el("section", { class: "own" }, [el("div", { class: "wrap" }, [
        el("div", {}, [el("h2", { text: "Make a list of your own" }),
          el("p", { text: "MallDrop saves things you want from any shop. " }, [el("a", { href: "/#how", text: "See how it works" })])]),
        el("div", { class: "store" }, [
          el(APP_STORE ? "a" : "span", { href: APP_STORE || null }, [el("img", { src: "/assets/app-store-badge.svg", alt: "Download on the App Store" })]),
          APP_STORE ? null : el("b", { text: "Coming soon" })])
      ])]),
      el("footer", { class: "wrap" }, [
        el("a", { href: "/malldrop-legal/privacy.html", text: "Privacy Policy" }),
        el("a", { href: "/malldrop-legal/terms.html", text: "Terms of Service" }),
        el("a", { href: "mailto:obelosai@icloud.com", text: "Support" })])
    ]));
    Array.prototype.slice.call(document.body.children).forEach(function (n) { if (n.tagName !== "SCRIPT") n.remove(); });
    document.body.insertBefore(page, document.body.firstChild);
  }
  function message(heading, text, withApp, retry) {
    var button = retry ? el("button", { class: "btn", type: "button", text: "Try again" }) : null;
    if (button) button.onclick = load;
    show(heading, [header(withApp), el("main", { class: "wrap gone" }, [el("h1", { text: heading }), text ? el("p", { text: text }) : null, button])]);
  }

  function collection(data) {
    var items = data.items, notes = items.some(function (i) { return i.note; });
    var count = !items.length ? "" : items.length + (items.length === 1 ? " thing" : " things") + (notes ? ", with notes." : ".");
    var name = data.name || "Shared collection";
    show(name, [
      header(true, el("div", { class: "head" }, [el("h1", { text: name }),
        el("p", { class: "by", text: (data.username ? "Shared by @" + data.username + ". " : "") + count })])),
      el("main", { class: "wrap" }, items.length ? [
        el("ul", { class: "list" }, items.map(function (i) {
          var price = money(i);
          return el("li", { class: "it" }, [storeLink(i, {}, [photo(i),
            el("div", { class: "row" }, [el("span", { text: title(i) }), price ? el("span", { text: price }) : null]),
            i.brand ? el("p", { class: "br", text: i.brand }) : null,
            i.note ? el("p", { class: "note", text: i.note }) : null,
            webLink(i.url) ? el("span", { class: "go", text: "View at store" }) : null])]);
        })),
        items.some(money) ? el("p", { class: "small", text: "Prices are from when each item was saved, so the store's price may be different." }) : null
      ] : [el("p", { class: "empty", text: "There's nothing in this collection yet." })])
    ]);
  }
  function product(data) {
    var i = data.items[0], price = money(i);
    var by = [i.brand, data.username ? "Shared by @" + data.username : null].filter(Boolean).join(". ");
    show(title(i), [header(true), el("main", { class: "wrap one" }, [photo(i), el("div", {}, [
      el("h1", { text: title(i) }), price ? el("p", { class: "p", text: price }) : null,
      by ? el("p", { class: "br", text: by + "." }) : null,
      i.note ? el("p", { class: "note", text: i.note }) : null,
      webLink(i.url) ? storeLink(i, { class: "btn", text: "View at store" }) : null,
      price ? el("p", { class: "small", text: "The price is from when it was saved, so the store's may be different." }) : null
    ])])]);
  }

  // Phones with MallDrop open the link in the app, so visitors here usually don't
  // have it. Closing the popup keeps it away for a week.
  function offerApp() {
    var KEY_CLOSED = "malldrop-offer-closed", week = 7 * 24 * 60 * 60 * 1000, closed = 0;
    try { closed = Number(localStorage.getItem(KEY_CLOSED)) || 0; } catch (e) {}
    if (Date.now() - closed < week || /Android/i.test(navigator.userAgent) || document.querySelector("dialog")) return;
    var close = el("button", { class: "x", type: "button", "aria-label": "Close" }, [el("span", { "aria-hidden": "true", text: "\u00d7" })]);
    var later = el("button", { class: "later", type: "button", text: APP_STORE ? "Not now" : "Keep looking" });
    var box = el("dialog", { class: "offer", "aria-labelledby": "offer-title" }, [el("div", { class: "in" }, [
      close, el("img", { src: "/assets/icon.png", alt: "" }),
      el("h2", { id: "offer-title", text: APP_STORE ? "Get MallDrop for iPhone" : "MallDrop is coming soon to iPhone" }),
      el("p", { text: "Save things you want from any shop, and share your own lists." }),
      APP_STORE ? el("a", { class: "btn", href: APP_STORE, text: "Download the app" }) : el("a", { class: "btn", href: "/#how", text: "See how it works" }),
      later])]);
    if (!box.showModal) return;
    close.onclick = later.onclick = function () { box.close(); };
    box.onclick = function (e) { if (e.target === box) box.close(); };
    box.onclose = function () {
      try { localStorage.setItem(KEY_CLOSED, String(Date.now())); } catch (e) {}
      box.remove();
    };
    document.body.appendChild(box);
    box.showModal();
  }

  function load() {
    var thing = kind === "c" ? "collection" : "item";
    message("Opening this " + thing + "…", null, true);
    var stop = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (stop) stop.abort(); }, 15000);
    fetch(API, { method: "POST", signal: stop && stop.signal, headers: { apikey: KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_kind: kind, p_id: id }) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        if (!data) message("This " + thing + " isn't available", "The person who shared it may have turned sharing off or deleted it. Ask them for a new link.", false);
        else { (kind === "c" ? collection : product)(data); setTimeout(offerApp, 1500); }
      })
      .catch(function () { message("We couldn't open this " + thing, "Check your internet connection, then try again.", true, true); })
      .then(function () { clearTimeout(timer); });
  }
  load();
})();
