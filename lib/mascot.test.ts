import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getEventListeners } from "node:events";
import { runInNewContext } from "node:vm";

const script = readFileSync(new URL("../public/amr-sprite.js", import.meta.url), "utf8");

// A browser with touch but zero reported touch points, as on mobile WebKit.
// Keep images pending to exercise permission handling independently of the renderer.
function mount(granted = true, reduced = false) {
  const win = Object.assign(new EventTarget(), {
    isSecureContext: true, orientation: 0,
    DeviceOrientationEvent: { requestPermission: async () => granted ? "granted" : "denied" },
    DeviceMotionEvent: { requestPermission: async () => "granted" },
  });
  const element = () => Object.assign(new EventTarget(), {
    dataset: {} as Record<string, string>, style: { removeProperty() {}, setProperty() {} },
    setAttribute() {}, removeAttribute() {}, remove() {}, append() {}, isConnected: true,
  });
  const figure = element();
  let first = true;
  const doc = Object.assign(new EventTarget(), {
    baseURI: "https://example.test/", createElement() {
      if (!first) return element();
      first = false;
      return figure;
    },
  });
  const connection = new EventTarget();
  runInNewContext(script, {
    window: win, document: doc, navigator: { maxTouchPoints: 0, connection },
    matchMedia: (query: string) => ({ matches: query.includes("coarse") || reduced }),
    getComputedStyle: () => ({}), screen: { width: 384, height: 816, orientation: { type: "portrait-primary", angle: 90 } },
    URL, AbortController, CustomEvent, Event, performance, Image: class {}, clearTimeout, setTimeout,
  });
  const actor = runInNewContext("window.AmrSprite.mount", { window: win })(element(), { assets: "/amr/", site: "test" });
  const tilt = (gamma: number) => win.dispatchEvent(Object.assign(new Event("deviceorientation"), { beta: 45, alpha: 0, gamma }));
  const listeners = () => ["devicemotion","deviceorientation"].map(type => getEventListeners(win,type).length);
  return { actor, figure, tilt, listeners, connection, replyPose: runInNewContext("window.AmrSprite.replyPose", { window: win }) };
}

test("chat matches the question and reserves playful greetings for direct messages", () => {
  const { actor, replyPose } = mount();
  try {
    assert.equal(replyPose("  شكرا!  "), "thanks");
    assert.equal(replyPose("It's my birthday!"), "birthday");
    assert.equal(replyPose("Can I get a book for a birthday?"), "sign");
    assert.equal(replyPose("I'm worried about my budget"), "listen");
    assert.equal(replyPose("Compare these books"), "compare");
    assert.equal(replyPose("كيف أبحث عن كتاب؟"), "sign");
    assert.equal(replyPose("How do I prepare for mentoring?"), "memo");
    assert.equal(replyPose("What is Fintech Bilinguals?"), null);
  } finally { actor.destroy(); }
});

test("tilt waits for consent, survives bandwidth changes and detaches when hidden or disabled", async () => {
  const { actor, figure, tilt, listeners, connection } = mount();
  try {
    assert.deepEqual(listeners(), [0,0]);
    assert.equal(actor.motionStatus().offer, true);
    assert.equal(await actor.enableMotion(), true);
    assert.deepEqual(listeners(), [1,1]);
    tilt(0);
    tilt(24);
    assert.equal(figure.dataset.lean, "right");
    connection.dispatchEvent(new Event("change"));
    tilt(-24);
    assert.equal(figure.dataset.lean, "left");
    actor.setOpen(true);
    assert.deepEqual(listeners(), [0,0]);
    actor.setOpen(false);
    assert.deepEqual(listeners(), [1,1]);
    actor.disableMotion();
    assert.deepEqual(listeners(), [0,0]);
    assert.equal(figure.dataset.lean, undefined);
    assert.equal(actor.motionStatus().offer, false);
  } finally { actor.destroy(); }
});

test("declined, cancelled and reduced-motion visits never subscribe", async () => {
  for (const [granted, reduced] of [[false,false],[true,false],[true,true]]) {
    const { actor, listeners } = mount(granted,reduced);
    try {
      if (reduced) assert.equal(actor.motionStatus().offer, false);
      const pending = actor.enableMotion();
      if (granted && !reduced) actor.disableMotion();
      assert.equal(await pending, false);
      assert.deepEqual(listeners(), [0,0]);
      assert.equal(actor.motionStatus().offer, false);
    } finally { actor.destroy(); }
  }
});
