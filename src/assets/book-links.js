// Tell Cal.com where a demo booking came from. Cal.com stores utm_* from the booking link on the
// booking itself (see the booking details page in Cal.com). No cookies: the first source of this
// visit is kept in sessionStorage and cleared when the tab closes. Nothing personal is sent.
(function (root) {
  var STORE = "ordenz-lp-ads"; // shared with lp-utm.js (ads landing pages)
  var FIRST = "ordenz-first";
  var KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
  var MAX = 80;

  function clip(v) {
    return String(v || "").replace(/[^\w .:/@+-]/g, "").slice(0, MAX);
  }

  // Pure: what to tell Cal.com, from the visit's first source.
  function calParams(track, first) {
    track = track || {};
    first = first || {};
    var ref = first.ref || "";
    return {
      utm_source: clip(track.utm_source) || ref || "direct",
      utm_medium: clip(track.utm_medium) || (ref ? "referral" : "none"),
      utm_campaign: clip(track.utm_campaign) || "website",
      utm_term: clip(track.utm_term),
      // The first page only matters when someone sent them (ad, Google, another site).
      utm_content: clip(track.utm_content) || (ref || track.utm_source ? clip(first.landing) : "")
    };
  }

  // Pure: add the params to a Cal.com URL (keeps theme/layout). Only cal.com links change.
  function withParams(href, params) {
    try {
      var u = new URL(href);
      if (u.hostname !== "cal.com" && u.hostname !== "app.cal.com") return href;
      KEYS.forEach(function (k) {
        if (params[k]) u.searchParams.set(k, params[k]);
        else u.searchParams.delete(k);
      });
      return u.toString();
    } catch (e) {
      return href;
    }
  }

  root.OrdenzBookLinks = { calParams: calParams, withParams: withParams };
  if (typeof document === "undefined" || typeof location === "undefined") return;

  function read(key) {
    try {
      var o = JSON.parse(sessionStorage.getItem(key) || "{}");
      return o && typeof o === "object" ? o : {};
    } catch (e) {
      return {};
    }
  }
  function write(key, o) {
    try {
      sessionStorage.setItem(key, JSON.stringify(o));
    } catch (e) {}
  }

  // First touch of this visit: UTMs from the address, the site that sent them, the first page.
  var track = read(STORE);
  try {
    var q = new URLSearchParams(location.search);
    var changed = false;
    KEYS.forEach(function (k) {
      var v = q.get(k);
      if (v && !track[k]) {
        track[k] = clip(v);
        changed = true;
      }
    });
    if (changed) write(STORE, track);
  } catch (e) {}
  var first = read(FIRST);
  if (!first.landing) {
    var ref = "";
    try {
      var r = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : "";
      if (r && r !== location.hostname.replace(/^www\./, "")) ref = clip(r);
    } catch (e) {}
    first = { landing: clip(location.pathname), ref: ref };
    write(FIRST, first);
  }

  var params = calParams(track, first);
  var frames = document.querySelectorAll("iframe.book-cal");
  for (var i = 0; i < frames.length; i++) {
    var src = frames[i].getAttribute("src");
    var next = src && withParams(src, params);
    // Reload only when the source differs from the default already in the page.
    if (next && next !== src) frames[i].setAttribute("src", next);
  }
  var links = document.querySelectorAll('a[href^="https://cal.com/"]');
  for (var j = 0; j < links.length; j++) links[j].setAttribute("href", withParams(links[j].getAttribute("href"), params));
})(typeof window !== "undefined" ? window : globalThis);
