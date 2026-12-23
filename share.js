// Shows a shared collection (/c/<id>) or product (/p/<id>) without the app.
(function () {
  var match = location.pathname.match(/^\/(c|p)\/([0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12})\/?$/);
  if (!match) return;
  var kind = match[1], id = match[2].toLowerCase(), appLink = "malldrop://" + kind + "/" + id;
  var RPC = "https://cbicbklhxglayyegbyuf.supabase.co/rest/v1/rpc/", API = RPC + "get_public_share";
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
  // Profile photo of whoever shared this, or the first letter of their name.
  function face(data) {
    var box = el("div", { class: "face", "aria-hidden": "true" }), src = webLink(data.avatar_url, true);
    var letter = function () { box.textContent = (data.username || "?").charAt(0).toUpperCase(); };
    if (!src) { letter(); return box; }
    var img = el("img", { src: src, alt: "", width: 84, height: 84 });
    img.onerror = letter;
    box.appendChild(img);
    return box;
  }
  function who(data, text) {
    return el("div", { class: "who" }, [face(data), el("div", {}, [el("b", { text: "@" + data.username }), el("span", { text: text })])]);
  }
  function byline(label, person) {
    return el("div", { class: "who" }, [face(person), el("div", {}, [el("span", { text: label }), el("b", { text: "@" + person.username })])]);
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
  function message(heading, text, withApp, retry, more) {
    var button = retry ? el("button", { class: "btn", type: "button", text: "Try again" }) : null;
    if (button) button.onclick = load;
    show(heading, [header(withApp), el("main", { class: "wrap gone" }, [el("h1", { text: heading }), text ? el("p", { text: text }) : null, button,
      more ? el("a", { class: "btn", href: "/#how", text: "See how MallDrop works" }) : null])]);
  }

  // "Report this", for people without the app. It reaches the same list as reports from the app.
  var REASONS = [["nudity", "Nudity or sexual"], ["hate", "Hate or threats"], ["violence", "Violent or graphic"], ["scam", "Scam or fake"], ["other", "Something else"]];
  function reportLink() {
    var button = el("button", { class: "flag", type: "button", text: "Report this" });
    button.onclick = report;
    return button;
  }
  function report() {
    if (document.querySelector("dialog")) return;
    var close = el("button", { class: "x", type: "button", "aria-label": "Close" }, [el("span", { "aria-hidden": "true", text: "\u00d7" })]);
    var send = el("button", { class: "btn", type: "submit", text: "Send report", disabled: "" });
    var more = el("textarea", { rows: 3, maxlength: 1000, "aria-label": "Anything to add?", placeholder: "Anything to add? (optional)" });
    var problem = el("p", { class: "problem", role: "alert" });
    var form = el("form", {}, REASONS.map(function (r) {
      return el("label", {}, [el("input", { type: "radio", name: "reason", value: r[0] }), el("span", { text: r[1] })]);
    }).concat([more, problem, send]));
    var inside = el("div", { class: "in" }, [close, el("h2", { id: "report-title", text: "Report this " + (kind === "c" ? "collection" : "product") }),
      el("p", { text: "What\u2019s wrong? They won\u2019t know it was you." }), form]);
    var box = el("dialog", { class: "offer report", "aria-labelledby": "report-title" }, [inside]);
    if (!box.showModal) return;
    form.onchange = function () { send.disabled = !form.querySelector(":checked"); };
    form.onsubmit = function (e) {
      e.preventDefault();
      var picked = form.querySelector(":checked");
      if (!picked || send.disabled) return;
      send.disabled = true; problem.textContent = "";
      fetch(RPC + "report_public_share", { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ p_kind: kind, p_id: id, p_reason: picked.value, p_details: more.value }) })
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          var done = el("button", { class: "btn", type: "button", text: "Done" });
          done.onclick = function () { box.close(); };
          inside.textContent = "";
          [close, el("h2", { id: "report-title", text: "Report sent" }), el("p", { text: "Thank you. We\u2019ll look at it within 24 hours." }), done].forEach(function (n) { inside.appendChild(n); });
          done.focus();
        })
        .catch(function () { problem.textContent = "Your report wasn\u2019t sent. Check your connection and try again."; send.disabled = false; });
    };
    close.onclick = function () { box.close(); };
    box.onclick = function (e) { if (e.target === box) box.close(); };
    box.onclose = function () { box.remove(); };
    document.body.appendChild(box);
    box.showModal();
  }

  function collection(data) {
    var items = data.items, notes = items.some(function (i) { return i.note; });
    var count = items.length + (items.length === 1 ? " thing" : " things") + (notes ? ", with notes" : "");
    var name = data.name || "Shared collection";
    show(name, [
      header(true, el("div", { class: "head" }, [el("h1", { text: name }),
        data.username ? who(data, items.length ? "shared " + count : "shared this list") : el("p", { class: "by", text: count })])),
      el("main", { class: "wrap" }, items.length ? [
        el("ul", { class: "list" }, items.map(function (i) {
          var price = money(i);
          return el("li", { class: "it" }, [storeLink(i, {}, [photo(i),
            el("div", { class: "row" }, [el("span", { text: title(i) }), price ? el("span", { text: price }) : null]),
            i.brand ? el("p", { class: "br", text: i.brand }) : null,
            i.note ? el("p", { class: "note", text: i.note }) : null,
            webLink(i.url) ? el("span", { class: "go", text: "View at store" }) : null])]);
        })),
        items.some(money) ? el("p", { class: "small", text: "Prices are from when each item was saved, so the store's price may be different." }) : null,
        reportLink()
      ] : [el("p", { class: "empty", text: "There's nothing in this collection yet." }), reportLink()])
    ]);
  }
  function product(data) {
    var i = data.items[0], price = money(i);
    show(title(i), [header(true), el("main", { class: "wrap one" }, [photo(i), el("div", {}, [
      el("h1", { text: title(i) }), price ? el("p", { class: "p", text: price }) : null,
      i.brand ? el("p", { class: "br", text: i.brand }) : null,
      data.username ? byline("Shared by", data) : null,
      data.saved_by && data.saved_by.username ? byline("Saved by", data.saved_by) : null,
      i.note ? el("p", { class: "note", text: i.note }) : null,
      webLink(i.url) ? storeLink(i, { class: "btn", text: "View at store" }) : null,
      price ? el("p", { class: "small", text: "The price is from when it was saved, so the store's may be different." }) : null,
      reportLink()
    ])])]);
  }

  // Phones with MallDrop open the link in the app, so visitors here usually don't
  // have it. Closing the popup keeps it away for a week.
  function offerApp(data) {
    var KEY_CLOSED = "malldrop-offer-closed", week = 7 * 24 * 60 * 60 * 1000, closed = 0;
    try { closed = Number(localStorage.getItem(KEY_CLOSED)) || 0; } catch (e) {}
    if (Date.now() - closed < week || /Android/i.test(navigator.userAgent) || document.querySelector("dialog")) return;
    var close = el("button", { class: "x", type: "button", "aria-label": "Close" }, [el("span", { "aria-hidden": "true", text: "\u00d7" })]);
    var later = el("button", { class: "later", type: "button", text: APP_STORE ? "Not now" : "Keep looking" });
    var box = el("dialog", { class: "offer", "aria-labelledby": "offer-title" }, [el("div", { class: "in" }, [
      close, el("div", { class: "duo" }, [data.username ? face(data) : null, el("img", { class: "icon", src: "/assets/icon.png", alt: "" })]),
      el("h2", { id: "offer-title", text: data.username ? "@" + data.username + (kind === "c" ? " made this list in MallDrop" : " shared this from MallDrop") : "This was shared from MallDrop" }),
      el("p", { text: (kind === "c" ? "Save this list and make your own, from any shop." : "Save things you want from any shop, and make your own lists.") +
        (APP_STORE ? "" : " It\u2019s coming soon to iPhone.") }),
      APP_STORE ? el("a", { class: "badge", href: APP_STORE }, [el("img", { src: "/assets/app-store-badge.svg", alt: "Download on the App Store" })])
        : el("a", { class: "btn", href: "/#how", text: "See how it works" }),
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
        if (!data && kind === "p") message("This isn't available", "The person who saved it may have stopped sharing it.", false, false, true);
        else if (!data) message("This " + thing + " isn't available", "The person who shared it may have turned sharing off or deleted it. Ask them for a new link.", false);
        else { (kind === "c" ? collection : product)(data); setTimeout(function () { offerApp(data); }, 1500); }
      })
      .catch(function () { message("We couldn't open this " + thing, "Check your internet connection, then try again.", true, true); })
      .then(function () { clearTimeout(timer); });
  }
  load();
})();
