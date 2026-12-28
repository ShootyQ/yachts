import { Pilot } from "./Pilot";
import { label } from "./marina";
import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import { io } from "socket.io-client";
import {
  Sailboat,
  Globe2,
  Store,
  Trophy,
  Anchor,
  Plus,
  Minus,
  LocateFixed,
  Orbit,
  X,
  Navigation,
  Ship,
  MapPin,
  ChevronRight,
  ArrowLeft,
  Users,
  Clock,
  Palette,
  Compass,
  Check,
  Sun,
  LockKeyhole,
} from "lucide-react";
import { ports, position, route, catalog, summer } from "./game";
import { render } from "./scene";
import "@fontsource-variable/manrope";
import "./style.css";
import { engine } from "./engine";
import { Chart } from "./Chart";
const solo = import.meta.env.MODE === "pages";
const config = solo
  ? { pay: false }
  : await fetch("/config").then((r) => r.json());
let auth,
  token = (localStorage.captain ||= Array.from(
    crypto.getRandomValues(new Uint8Array(32)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join(""));
if (config.url) {
  auth = (await import("@supabase/supabase-js")).createClient(
    config.url,
    config.key,
  ).auth;
}
async function api(action, data = {}) {
  if (solo) {
    const saveKey = "yachts.solo.v1";
    const world = JSON.parse(localStorage.getItem(saveKey) || "null") ?? {
      users: {},
      shows: {},
      orders: {},
      issued: {},
    };
    const result = await engine(world).act("captain", { action, ...data });
    localStorage.setItem(saveKey, JSON.stringify(world));
    return result;
  }
  const bearer = auth
    ? (await auth.getSession()).data.session?.access_token
    : token;
  if (!bearer) return {};
  const r = await fetch("/api", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + bearer,
    },
    body: JSON.stringify({ action, ...data }),
  });
  const res = await r.json();
  if (!r.ok) throw Error(res.message);
  return res;
}
const places = Object.keys(ports),
  duration = (t) =>
    Math.floor(t / 3600000) +
    "h " +
    Math.floor((t / 60000) % 60) +
    "m " +
    Math.floor((t / 1000) % 60) +
    "s";
const date = (t) =>
  new Date(t).toISOString().slice(0, 16).replace("T", " ") + " UTC";
function App() {
  const [state, set] = useState(),
    [panel, open] = useState(""),
    [world, globe] = useState(false),
    [chart, mapView] = useState(location.hash.startsWith("#voyage=")),
    [selected, select] = useState(""),
    [preview, view] = useState(null),
    [to, dest] = useState("Monaco"),
    [msg, say] = useState(""),
    [time, tick] = useState(Date.now()),
    [auto, orbit] = useState(false);
  const [online, count] = useState(0);
  const el = useRef(),
    markers = useRef(),
    controls = useRef(),
    timer = useRef(),
    latest = useRef(0);
  function notice(m) {
    say(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => say(""), 4500);
  }
  async function refresh() {
    try {
      const s = await api("state");
      if (s.t < latest.current) return;
      latest.current = s.t;
      set({ ...s, offset: s.t - Date.now() });
    } catch (e) {
      notice(e.message);
    }
  }
  useEffect(() => {
    const socket = solo ? null : io();
    socket?.on("online", count);
    socket?.on("connect", refresh);
    socket?.on("change", refresh);
    refresh();
    const a = setInterval(() => tick(Date.now()), 1000),
      c = setInterval(refresh, 30000);
    return () => {
      socket?.disconnect();
      clearInterval(a);
      clearInterval(c);
    };
  }, []);
  const now = time + (state?.offset || 0),
    me = state?.users?.find((u) => u.publicId === state.me),
    fleet =
      state?.users?.flatMap((u) =>
        u.fleet.map((b) => ({ ...b, owner: u.name, mine: u === me })),
      ) || [];
  const own = fleet.filter((b) => b.mine),
    b = fleet.find((b) => b.uid === selected) ||
      own[0] || {
        id: 0,
        name: "Solstice",
        speed: 12,
        to,
        color: "#ffffff",
        mine: true,
      };
  const s = position(b, now),
    d = catalog[b.id],
    p = catalog[preview];
  const display = p
    ? { ...b, id: p.id, end: 0 }
    : s.arrived
      ? { ...b, end: 0 }
      : b;
  useEffect(() => {
    function load() {
      if (location.hash.startsWith("#voyage=")) {
        close();
        globe(false);
        mapView(true);
      }
    }
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);
  const [pilot, setPilot] = useState(false);
  const sailingIn =
    pilot && b.mine && !b.end && Number.isInteger(b.berth) && !chart;
  const mapped = chart && !!me;
  useEffect(() => {
    if (mapped || sailingIn) return;
    orbit(false);
    return render(el.current, display, world, s.point, markers, controls);
  }, [
    sailingIn,
    mapped,
    world,
    display.id,
    display.color,
    b.uid,
    b.to,
    !!display.end,
    b.start,
  ]);
  useEffect(() => {
    if (b.end && s.arrived) {
      notice("Arrived in " + b.to);
      refresh();
    }
  }, [s.arrived, b.uid]);
  function close() {
    view(null);
    open("");
  }
  function focus(x) {
    close();
    mapView(false);
    select(x.uid);
    globe(false);
  }
  function show(name) {
    view(null);
    open(panel === name ? "" : name);
  }
  async function act(action, data = {}) {
    try {
      const r = await api(action, data);
      if (r.url) {
        location.assign(r.url);
        return;
      }
      setPilot(false);
      if (action !== "join") mapView(false);
      if (r.uid) select(r.uid);
      await refresh();
      close();
      globe(false);
      if (!(action === "join" && chart))
        notice(
          {
            join: "Welcome aboard",
            buy: "Added to your fleet",
            sail: "Course set for " + data.to,
            dock: "Lines secured · Welcome to " + b.to,
            edit: "Yacht updated",
            vote: "Vote recorded",
            enter: "Berth reserved",
          }[action],
        );
    } catch (e) {
      notice(e.message);
    }
  }
  const choices = (
    <select value={to} onChange={(e) => dest(e.target.value)}>
      {places.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  );
  const current = s.arrived ? b.to : "To " + b.to;
  const item = (x) => (
    <button className="row" key={x.uid} onClick={() => focus(x)}>
      <Ship />
      <span>
        {x.name}
        <small>
          {x.owner} · {x.end ? "To " : ""}
          {x.to}
        </small>
      </span>
      <ChevronRight />
    </button>
  );
  const joining = state && !me,
    login = joining && !state.users;
  const nav = [
    ["World", Globe2],
    ["My fleet", Sailboat],
    ["Shipyard", Store],
    ["Shows", Trophy],
  ];
  const seconds = new Date(now).toISOString().slice(11, 19);
  const localHour =
    (new Date(now).getUTCHours() + 24 + Math.round(s.point[0] / 15)) % 24;
  return (
    <main className={world ? "space" : ""}>
      {sailingIn && (
        <Pilot
          boat={b}
          fleet={fleet}
          solo={solo}
          onExit={() => setPilot(false)}
          save={(inputs) =>
            act("dock", { uid: b.uid, to: b.to, berth: b.berth, inputs })
          }
        />
      )}
      <div id="scene" ref={el} />
      {mapped && (
        <Chart
          fleet={fleet}
          boat={b.mine ? b : own[0]}
          now={now}
          solo={solo}
          focus={focus}
          globe={() => {
            mapView(false);
            globe(true);
          }}
          course={(x) => {
            if (!b.mine) select(own[0].uid);
            dest(x);
            open("Set course");
          }}
        />
      )}
      <div ref={markers}>
        {world &&
          places.map((x) => (
            <button
              className="pin"
              data-priority="0"
              title={x}
              key={x}
              data-pos={ports[x]}
              onClick={() => {
                if (b.mine) {
                  dest(x);
                  open("Set course");
                } else notice(x);
              }}
            >
              <MapPin />
              {x}
            </button>
          ))}
        {world &&
          fleet.map((x) => (
            <button
              key={x.uid}
              className="pin vessel"
              data-priority={x.uid === b.uid ? 2 : 1}
              data-pos={position(x, now).point}
              onClick={() => focus(x)}
            >
              <Ship />
              {x.name}
            </button>
          ))}
      </div>
      <header inert={!me || sailingIn}>
        <div className="brand">
          <Sailboat />
          YACHTS
        </div>
        <nav>
          {nav.map(([name, Icon]) => (
            <button
              key={name}
              className={
                (
                  name === "World"
                    ? !panel && (mapped || world)
                    : panel === name
                )
                  ? "active"
                  : ""
              }
              onClick={() => {
                if (name === "World") {
                  close();
                  mapView(!mapped);
                  globe(false);
                } else show(name);
              }}
            >
              <Icon />
              {name === "World" ? (mapped ? "Harbor" : "World map") : name}
            </button>
          ))}
        </nav>
        <button className="live" onClick={() => show("Captains")}>
          {solo ? (
            "SOLO DEMO"
          ) : (
            <>
              <i /> LIVE <b /> <Users />
              {online}
            </>
          )}
        </button>
      </header>
      {!world && !mapped && (
        <div className="location">
          <MapPin />
          {s.arrived ? b.to : "At sea"}
          <b />
          <Clock />
          {seconds} UTC
        </div>
      )}
      {!panel && me && !mapped && !sailingIn && (
        <>
          <section className="card">
            <label>
              <i />
              {s.arrived
                ? b.moored
                  ? "Docked · " + label(b.berth)
                  : Number.isInteger(b.berth)
                    ? "Berth " + label(b.berth) + " reserved"
                    : "At anchor"
                : "Under way"}
            </label>
            <button className="title" onClick={() => open("Vessel details")}>
              {b.name}
              <ChevronRight />
            </button>
            <small>
              {d.length} m {d.type} · {current}
            </small>
            {b.mine && !world && !b.end && Number.isInteger(b.berth) && (
              <button
                style={{ width: "100%", background: "#e0f6f2", marginTop: 10 }}
                onClick={() => {
                  say("");
                  setPilot(true);
                }}
              >
                <Anchor />
                {b.moored ? "Practice docking" : "Pilot into berth"}
              </button>
            )}
            <div className="metrics">
              <span>
                <Navigation />
                {s.arrived ? 0 : b.speed} kn
              </span>
              <b />
              <span>
                <Compass />
                {s.arrived
                  ? ((b.mileage || 0) + s.miles).toFixed(1) + " nm"
                  : duration(b.end - now)}
              </span>
            </div>
            <button
              className="primary"
              onClick={() => {
                dest(places.find((x) => x !== b.to));
                open(b.mine ? "Set course" : "Vessel details");
              }}
            >
              <Navigation />
              {b.mine
                ? s.arrived
                  ? "Set course"
                  : "Redirect"
                : "Inspect yacht"}
            </button>
          </section>
          <div className="tools">
            <button
              title={world ? "Harbor view" : "World map"}
              onClick={() => (world ? globe(false) : mapView(true))}
            >
              {world ? <Anchor /> : <Globe2 />}
            </button>
            <button
              title="Orbit camera"
              className={auto ? "active" : ""}
              onClick={() => orbit(controls.current.spin())}
            >
              <Orbit />
            </button>
            <button
              title="Center camera"
              onClick={() => {
                controls.current.reset();
                orbit(false);
              }}
            >
              <LocateFixed />
            </button>
            <button title="Zoom in" onClick={() => controls.current.zoom(0.8)}>
              <Plus />
            </button>
            <button
              title="Zoom out"
              onClick={() => controls.current.zoom(1.25)}
            >
              <Minus />
            </button>
          </div>
        </>
      )}
      {panel && me && (
        <aside key={panel + preview}>
          <div className="head">
            {p && (
              <button onClick={() => view(null)}>
                <ArrowLeft />
              </button>
            )}
            <h2>{p?.name || panel}</h2>
            <button onClick={close}>
              <X />
            </button>
          </div>
          {panel === "My fleet" && (
            <>
              {own.map(item)}
              <button className="primary" onClick={() => open("Shipyard")}>
                Visit shipyard
              </button>
            </>
          )}
          {panel === "Captains" && fleet.map(item)}
          {panel === "Set course" && (
            <>
              <p>
                {b.name} · {b.speed} knots · Real time
              </p>
              {places
                .filter((x) => !s.arrived || x !== b.to)
                .sort((a, c) => Number(c === to) - Number(a === to))
                .map((x) => {
                  const trip = route(b, x, now);
                  return (
                    <button
                      key={x}
                      className={"row " + (to === x ? "chosen" : "")}
                      onClick={() => dest(x)}
                    >
                      <MapPin />
                      <span>
                        {x}
                        <small>
                          {trip.distance.toFixed(1)} nm ·{" "}
                          {duration(trip.end - now)}
                        </small>
                      </span>
                      {to === x && <Check />}
                    </button>
                  );
                })}
              {(!s.arrived || to !== b.to) && b.mine && (
                <button
                  className="primary sticky"
                  onClick={() => act("sail", { uid: b.uid, to })}
                >
                  Sail to {to}
                </button>
              )}
            </>
          )}
          {panel === "Vessel details" && (
            <>
              <h3>
                {b.name} · #{b.serial}
              </h3>
              <p>
                {b.owner} · {d.name} {d.type}
                <br />
                {d.length} m · {d.speed} kn · {(b.mileage + s.miles).toFixed(2)}{" "}
                nm
                <br />
                {d.cap ? "Numbered · " + d.cap + " worldwide · " : ""}
                {d.season ? "Summer · " : ""}
                {d.reward || ""}
                <br />
                Delivered {date(b.created)}
                <br />
                Ports visited · {b.visited.join(", ")}
                <br />
                Local solar hour · {localHour}:00
              </p>
              {b.awards.map((x) => (
                <p key={x}>🏆 {x}</p>
              ))}
              {b.mine && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    act("edit", {
                      uid: b.uid,
                      ...Object.fromEntries(new FormData(e.currentTarget)),
                    });
                  }}
                >
                  <label>Yacht name</label>
                  <input
                    name="name"
                    required
                    maxLength={24}
                    defaultValue={b.name}
                  />
                  <label>Hull color</label>
                  <input type="color" name="color" defaultValue={b.color} />
                  <button className="primary">
                    <Palette />
                    Save changes
                  </button>
                </form>
              )}
              <h3>Logbook</h3>
              {b.log
                .slice()
                .reverse()
                .map((x) => (
                  <p key={x.time}>
                    {x.redirect ? "Redirected en route to " : "Reached "}
                    {x.to} · {x.miles.toFixed(1)} nm
                    <br />
                    {date(x.time)}
                  </p>
                ))}
            </>
          )}
          {panel === "Shipyard" && !p && (
            <>
              {!config.pay && <p>Sandbox · Free test orders. No charges.</p>}
              {catalog.map((x) => (
                <button
                  key={x.id}
                  className="row"
                  onClick={() => {
                    mapView(false);
                    view(x.id);
                    globe(false);
                  }}
                >
                  <Sailboat />
                  <span>
                    {x.name}
                    <small>
                      {x.type} · {x.length} m{" "}
                      {x.cap ? " · " + x.cap + " made" : ""}
                      {x.season ? " · Summer" : ""}
                    </small>
                  </span>
                  {own.some((y) => y.id === x.id) ? (
                    <Check />
                  ) : x.reward ? (
                    <Trophy />
                  ) : (
                    "$" + (x.price / 100).toFixed(2)
                  )}
                </button>
              ))}
            </>
          )}
          {p && (
            <>
              <p>
                {p.type} · {p.length} m · {p.speed} knots
              </p>
              {p.cap && (
                <p>
                  Numbered edition · {state.issued[p.id] || 0} of {p.cap} issued
                </p>
              )}
              {p.season && <p>Returns each June 1 through August 31 UTC</p>}
              {p.reward && <p>Unlock by achievement · {p.reward}</p>}
              <label>Delivery marina</label>
              {choices}
              <button
                className="primary"
                disabled={
                  !p.id ||
                  own.some((x) => x.id === p.id) ||
                  state.issued[p.id] >= p.cap ||
                  (p.season && !summer(now))
                }
                onClick={() => act("buy", { id: p.id, to })}
              >
                {own.some((x) => x.id === p.id)
                  ? "Owned"
                  : state.issued[p.id] >= p.cap
                    ? "Sold out"
                    : p.reward
                      ? "Claim reward"
                      : (config.pay ? "Checkout" : "Test order") +
                        " · $" +
                        (p.price / 100).toFixed(2)}
              </button>
              <p>
                Virtual item only.{" "}
                {config.pay
                  ? "Card checkout via Stripe."
                  : "Sandbox only. No money is charged."}
              </p>
            </>
          )}
          {panel === "Shows" && (
            <>
              <p>
                {solo &&
                  "Solo preview. Other players and voting require the multiplayer server. "}
                Enter at the host marina in the 24 hours before opening. Voting
                lasts one day. One entry and vote per captain. Earliest entry
                wins ties.
              </p>
              {state.shows.map((e) => {
                const trip = route(b, e.port, now);
                return (
                  <article key={e.start}>
                    <h3>
                      {e.start === state.first ? "Founders · " : ""}
                      {e.port} Boat Show
                    </h3>
                    {date(e.start)}
                    <p>
                      {trip.distance
                        ? "Depart by " + date(e.start - (trip.end - now))
                        : "At venue"}{" "}
                      · {e.entries.length} entries
                    </p>
                    {now < e.start && (
                      <button
                        className="row"
                        disabled={
                          !b.mine ||
                          now < e.start - 86400000 ||
                          !!trip.distance ||
                          e.entries.includes(b.uid)
                        }
                        onClick={() =>
                          act("enter", { uid: b.uid, start: e.start })
                        }
                      >
                        {e.entries.includes(b.uid)
                          ? "Registered"
                          : "Enter " + b.name}
                      </button>
                    )}
                    {e.entries.map((uid) => {
                      const x = fleet.find((y) => y.uid === uid);
                      return (
                        <div key={uid}>
                          {item(x)}
                          {now >= e.start && (
                            <button
                              disabled={!!e.voted || x.mine}
                              onClick={() =>
                                act("vote", { uid, start: e.start })
                              }
                            >
                              Vote · {e.votes.filter((v) => v === uid).length}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </article>
                );
              })}
            </>
          )}
        </aside>
      )}
      {joining && (
        <div className="welcome">
          <section>
            <label>
              <i />
              Starter yacht
            </label>
            <h2>Solstice</h2>
            {login ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const { error } = await auth.signInWithOtp({
                    email: e.currentTarget.email.value,
                  });
                  notice(
                    error?.message || "Check your email for a sign-in link",
                  );
                }}
              >
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="Email address"
                />
                <button className="primary">Send sign-in link</button>
              </form>
            ) : (
              <>
                <p>18 m cruiser · Choose your home port</p>
                {solo && (
                  <p>
                    Progress saves in this browser. All purchases are simulated.
                  </p>
                )}
                {choices}
                <button className="primary" onClick={() => act("join", { to })}>
                  Launch yacht <ChevronRight />
                </button>
              </>
            )}
          </section>
        </div>
      )}
      {msg && <div className="toast">{msg}</div>}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
