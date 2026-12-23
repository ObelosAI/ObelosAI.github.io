// "Are you sure?" page for the buttons in a report email. Opening it changes nothing.
(function () {
  "use strict";
  var API = "https://cbicbklhxglayyegbyuf.supabase.co/functions/v1/report-review";
  var card = document.getElementById("card");

  function el(tag, props, text) {
    var n = document.createElement(tag);
    for (var k in props) n.setAttribute(k, props[k]);
    if (text) n.textContent = text;
    return n;
  }
  function show(title, lines, more) {
    card.textContent = "";
    card.appendChild(el("h1", {}, title));
    lines.concat(more || []).forEach(function (x) { card.appendChild(typeof x === "string" ? el("p", {}, x) : x); });
  }
  function call(body) {
    return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) {
        if (r.status === 404) return null;
        if (!r.ok) throw new Error(r.status);
        return r.json();
      });
  }
  function gone() { show("This link doesn’t work", ["It may be incomplete or more than 30 days old."]); }

  function withdrawn() { show("This report was withdrawn", ["The person who sent it changed their mind. There’s nothing left to do."]); }

  function start() {
    var m = location.hash.match(/^#([0-9a-f]{64})\.(keep|remove|remove_person|photo)$/);
    if (!m) return gone();
    card.textContent = ""; card.appendChild(el("p", {}, "Loading…"));
    var isPhoto = m[2] === "photo";
    call(isPhoto ? { token: m[1], photo: true } : { token: m[1] })
      .then(function (r) { if (!r) gone(); else if (isPhoto) secondLook(m[1], r); else ask(m[1], m[2], r); })
      .catch(function () {
        var again = el("button", { type: "button", class: "main" }, "Try again");
        again.onclick = start;
        show("Couldn’t load the report", ["Check your connection and try again."], [again]);
      });
  }

  // A refused photo its owner asked us to look at again. It stays hidden until you ask for it.
  function answered(r) {
    var who = "@" + r.username;
    if (r.status === "allowed") return show("Photo added", [r.used === false ? who + " has picked a different photo since, so this one wasn’t used." : "It’s now " + who + "’s " + (r.profile ? "profile" : "product") + " photo."]);
    if (r.status === "refused") return show("Photo refused", ["It has been deleted, and it was never shown to anyone else."]);
    show("They sent a newer photo", [who + " asked about a different photo instead. Look for the newer email."]);
  }
  function secondLook(token, r) {
    if (r.status !== "waiting") return answered(r);
    var who = "@" + r.username;
    var problem = el("p", { class: "problem", role: "alert" });
    var frame = el("div", {});
    var see = el("button", { type: "button", class: "main" }, "Show the photo");
    var yes = el("button", { type: "button", class: "main", disabled: "" }, "Allow it");
    var no = el("button", { type: "button", class: "red" }, "Refuse and delete it");
    function send(action, then) {
      see.disabled = yes.disabled = no.disabled = true; problem.textContent = "";
      call({ token: token, photo: true, action: action }).then(function (x) { if (x) then(x); else gone(); }).catch(function () {
        problem.textContent = "That didn’t work. Check your connection and try again.";
        see.disabled = no.disabled = false; yes.disabled = !frame.firstChild;
      });
    }
    see.onclick = function () {
      send("show", function (x) {
        if (!x.url) return answered(x);
        var img = el("img", { class: "photo big", alt: "The refused photo", referrerpolicy: "no-referrer" });
        img.onload = function () { yes.disabled = no.disabled = false; see.remove(); };
        img.onerror = function () { frame.textContent = ""; problem.textContent = "The photo didn’t load. Try again."; see.disabled = no.disabled = false; };
        img.src = x.url; frame.textContent = ""; frame.appendChild(img);
      });
    };
    yes.onclick = function () { send("allow", answered); };
    no.onclick = function () { send("refuse", answered); };
    show("Second look", [
      who + " wants this as their " + (r.profile ? "profile photo" : "product photo") + ". MallDrop refused it: " + r.reason + ".",
      "If it could show a child in a sexual way, don’t allow or refuse it here, and don’t save it or send it to anyone. Report it at report.cybertip.org.",
    ], [frame, problem, see, yes, no]);
  }

  function ask(token, action, r) {
    var who = "@" + r.username, person = action === "remove_person", keep = action === "keep";
    if (r.status === "withdrawn") return withdrawn();
    if (person && !r.person_exists) return show(who + " is already gone", ["Their account has been deleted. There’s nothing left to do."]);
    if (!person && r.kind !== "person" && !r.item_exists) return show("Already gone", ["This " + r.kind + " has been deleted. There’s nothing left to do."]);
    if (!person && r.kind === "person" && !r.person_exists) return show(who + " is already gone", ["Their account has been deleted. There’s nothing left to do."]);
    if (keep && r.status === "kept") return show("Already kept", ["You’ve answered this report. There’s nothing left to do."]);

    var title, what, yes, done;
    if (keep) {
      title = r.kind === "person" ? "Keep " + who + "?" : "Keep “" + r.name + "”?";
      what = r.kind === "person" ? "Nothing changes, and the report is closed." : "It stays in MallDrop, and the report is closed. The person who reported it still won’t see it.";
      yes = "Yes, keep it"; done = ["Kept", "The report is closed."];
      if (r.kind === "person") yes = "Yes, keep them";
    } else if (person) {
      title = "Remove " + who + " from MallDrop?";
      what = "This deletes their whole account: their profile, photos, products and collections. They won’t be told. It can’t be undone.";
      yes = "Yes, remove " + who; done = [who + " is removed", "Their account and everything in it has been deleted."];
    } else {
      title = "Remove “" + r.name + "”?";
      what = r.kind === "product"
        ? "This deletes it from " + who + "’s MallDrop, along with any photo they added, and its links stop working. They won’t be told. It can’t be undone."
        : "This deletes the collection from " + who + "’s MallDrop, and its link stops working. The products in it stay in their account. They won’t be told. It can’t be undone.";
      yes = "Yes, remove it"; done = ["Removed", "It’s gone from MallDrop."];
    }

    var items = [];
    if (r.image && /^https:\/\//i.test(r.image)) {
      var img = el("img", { class: "photo", src: r.image, alt: "Reported photo" });
      img.onerror = function () { img.remove(); };
      items.push(img);
    }
    var problem = el("p", { class: "problem", role: "alert" });
    var go = el("button", { type: "button", class: keep ? "main" : "red" }, yes);
    var no = el("button", { type: "button" }, "Cancel");
    no.onclick = function () { show("Nothing changed", ["The report is still waiting for an answer. You can use the buttons in the email again."]); };
    go.onclick = function () {
      go.disabled = no.disabled = true; go.textContent = "Working…"; problem.textContent = "";
      call({ token: token, action: action }).then(function (ok) { if (ok && ok.status === "withdrawn") withdrawn(); else if (ok) show(done[0], [done[1]]); else gone(); })
        .catch(function () {
          problem.textContent = "That didn’t work. Check your connection and try again.";
          go.disabled = no.disabled = false; go.textContent = yes;
        });
    };
    show(title, [what], items.concat([problem, go, no]));
  }

  window.addEventListener("hashchange", start);
  start();
})();
