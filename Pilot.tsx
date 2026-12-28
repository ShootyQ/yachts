import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowDown,
  RotateCcw,
  RotateCw,
  Anchor,
  X,
  OctagonPause,
} from "lucide-react";
import { keys, tick, spawn, ready, side, label } from "./marina";
import { marinaScene } from "./scene";
import "./pilot.css";
const keyboard = {
  ArrowUp: 1,
  KeyW: 1,
  ArrowDown: 2,
  KeyS: 2,
  ArrowLeft: 4,
  KeyA: 4,
  ArrowRight: 8,
  KeyD: 8,
  Space: 16,
};
export function Pilot({ boat, fleet, solo, onExit, save }) {
  const el = useRef(null),
    held = useRef(new Set()),
    log = useRef([]),
    [p, update] = useState(spawn),
    [busy, setBusy] = useState(false);
  const n = boat.berth,
    dir = side(n);
  const neighbors = new Map(
    fleet
      .filter(
        (v) =>
          v.to === boat.to &&
          v.moored &&
          v.uid !== boat.uid &&
          Math.floor(v.berth / 50) === Math.floor(n / 50) &&
          Math.abs(Math.floor(v.berth / 2) - Math.floor(n / 2)) <= 7,
      )
      .map((v) => [v.berth, v]),
  );
  const signature = Array.from(
    neighbors.values(),
    (x) => x.uid + x.color + x.berth,
  ).join();
  const sim = useRef(spawn()),
    paused = useRef(false);
  function retry() {
    log.current = [];
    held.current.clear();
    sim.current = spawn();
    update({ ...sim.current });
  }
  useEffect(() => {
    const scene = marinaScene(el.current, boat, neighbors, solo);
    const controls = held.current;
    function down(e) {
      if (keyboard[e.code]) {
        e.preventDefault();
        controls.add(keyboard[e.code]);
      }
    }
    function up(e) {
      controls.delete(keyboard[e.code]);
    }
    function clear() {
      controls.clear();
    }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    let frame,
      last = performance.now(),
      acc = 0;
    function draw(t) {
      const state = sim.current;
      acc += Math.min(t - last, 250);
      last = t;
      if (acc >= 50) {
        const input = Array.from(controls).reduce((v, x) => v | x, 0);
        while (acc >= 50) {
          if (
            !paused.current &&
            log.current.length < 12000 &&
            (input || state.speed)
          ) {
            tick(state, input, n);
            log.current.push(input);
          }
          acc -= 50;
        }
        update({ ...state });
        scene.draw(state, t, ready(state, n));
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      scene.dispose();
      clear();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, [signature, boat.uid, n]);
  const distance = Math.hypot(p.x - dir * 17, p.z);
  const aligned = Math.sin(p.yaw) * dir > 0.95;
  const hint =
    log.current.length >= 12000
      ? "Time limit reached · Restart"
      : p.hit
        ? "Obstruction · Reverse or turn away"
        : ready(p, n)
          ? "In position · Secure your lines"
          : Math.abs(p.z) > 2
            ? "Follow the dashed line to the turn"
            : !aligned
              ? "Turn " +
                (dir === 1 ? "right" : "left") +
                " toward the yellow berth"
              : p.x * dir > 19.2
                ? "Reverse slowly into the berth"
                : distance > 2.25
                  ? "Ease into the highlighted berth"
                  : "Brake to below 1 knot";
  function control(k, title, Icon) {
    const value = keys[k];
    return (
      <button
        title={title}
        aria-label={title}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          held.current.add(value);
        }}
        onLostPointerCapture={() => held.current.delete(value)}
        onPointerUp={() => held.current.delete(value)}
        onPointerCancel={() => held.current.delete(value)}
        className={held.current.has(value) ? "pressed" : ""}
      >
        <Icon />
        {title}
      </button>
    );
  }
  return (
    <div className="pilot">
      <div ref={el} className="waterway" />
      <div className="pilotHead">
        <div>
          <label>
            {boat.to} · Berth {label(n)}
          </label>
          <h2>{boat.name}</h2>
          <small>
            {solo ? "Simulated neighbors" : "Shared marina"} ·{" "}
            {dir > 0 ? "Starboard" : "Port"} side
          </small>
        </div>
        <button disabled={busy} onClick={retry}>
          Restart
        </button>
        <button aria-label="Exit pilot mode" disabled={busy} onClick={onExit}>
          <X />
        </button>
      </div>
      <div className="instruments">
        <div>
          <strong>{(p.speed * 1.94384).toFixed(1)} kn</strong> ·{" "}
          {distance.toFixed(1)} m ·{" "}
          {Math.round(((((p.yaw * 180) / Math.PI) % 360) + 360) % 360)}°
        </div>
        <span>{hint}</span>
        {ready(p, n) && (
          <button
            disabled={busy}
            className="primary"
            onClick={async () => {
              paused.current = true;
              setBusy(true);
              try {
                await save([...log.current]);
              } finally {
                paused.current = false;
                setBusy(false);
              }
            }}
          >
            <Anchor />
            Moor yacht
          </button>
        )}
      </div>
      <div className="helm">
        <div>
          {control("left", "Left", RotateCcw)}
          {control("right", "Right", RotateCw)}
        </div>
        <div>
          {control("reverse", "Reverse", ArrowDown)}
          {control("brake", "Brake", OctagonPause)}
          {control("forward", "Ahead", ArrowUp)}
        </div>
      </div>
      <div className="pilotHelp">
        Hold controls or use WASD / arrows · Space brakes · Turn at rest
      </div>
    </div>
  );
}
