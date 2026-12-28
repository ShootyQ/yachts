import { capacity, label } from "./marina";
import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { feature } from "topojson-client";
import atlas from "world-atlas/countries-50m.json";
import { geoInterpolate } from "d3-geo";
import {
  Anchor,
  Navigation,
  Plus,
  Minus,
  LocateFixed,
  Globe2,
  X,
  Share2,
  Ship,
  MapPin,
  Search,
} from "lucide-react";
import { position, ports, route, catalog } from "./game";
import { traffic, linkFor, readVoyage } from "./traffic";
import "./chart.css";

const land = feature(atlas, atlas.objects.countries);
// Keep polygons spanning the date line continuous on both edges.
land.features = land.features.filter((c) => c.properties.name !== "Antarctica");
for (const country of land.features) {
  const g = country.geometry;
  const result = [];
  for (const poly of g.type === "Polygon" ? [g.coordinates] : g.coordinates) {
    const ring = poly[0];
    if (!ring.some(([x], i) => i && Math.abs(x - ring[i - 1][0]) > 180)) {
      result.push(poly);
      continue;
    }
    for (const shift of [0, -360]) {
      result.push(
        poly.map((r) =>
          r.map(([x, y]) => [
            Math.max(-180, Math.min(180, (x < 0 ? x + 360 : x) + shift)),
            y,
          ]),
        ),
      );
    }
  }
  country.geometry = { type: "MultiPolygon", coordinates: result };
}
const latlng = ([x, y]) => [y, x];
const cities = Object.entries(ports).map(([name, point]) => ({
  name,
  point,
  port: true,
  uid: "port" + name,
}));
const bounds = [
  [-65, -180],
  [73, 180],
];
function fit(map) {
  map.fitBounds(bounds, {
    animate: false,
    paddingTopLeft: [14, innerWidth < 881 ? 152 : 96],
    paddingBottomRight: [14, 83],
  });
}
function lineFor(path) {
  const lines = [[]];
  for (let i = 1; i < path.length; i++) {
    const interp = geoInterpolate(path[i - 1], path[i]);
    for (let j = 0; j <= 12; j++) {
      const [x, y] = interp(j / 12),
        last = lines.at(-1).at(-1);
      if (last && Math.abs(last[1] - x) > 180) lines.push([]);
      lines.at(-1).push([y, x]);
    }
  }
  return lines;
}
export function Chart({ fleet, boat, now, solo, focus, course, globe }) {
  const canvas = useRef(null),
    [map, setMap] = useState(null),
    [, redraw] = useState(0);
  const [shared, setShared] = useState(() => readVoyage(location.hash));
  const [selected, pick] = useState(shared?.uid || ""),
    [query, search] = useState(""),
    [list, setList] = useState(null),
    [copied, copy] = useState("");
  const [demo, toggle] = useState(solo);
  const vessels = [
    ...fleet,
    ...(shared ? [shared] : []),
    ...(demo ? traffic(now) : []),
  ];
  const points = [
    ...vessels.map((v) => ({ ...v, point: position(v, now).point })),
    ...cities,
  ];
  const active = points.find((x) => x.uid === selected);
  const plan = active?.port ? route(boat, active.name, now) : active || boat;
  const path = plan.end > now ? plan.path : null;
  useEffect(() => {
    const m = L.map(canvas.current, {
      zoomControl: false,
      attributionControl: false,
      minZoom: 0,
      maxZoom: 11,
      zoomSnap: 0.1,
      zoomAnimation: false,
      preferCanvas: true,
      maxBounds: [
        [-86, -225],
        [86, 225],
      ],
    });
    fit(m);
    if (innerWidth < 650) m.setView([20, 10], 1.55);
    L.geoJSON(land, {
      interactive: false,
      style: {
        color: "#87b9b1",
        weight: 0.6,
        fillColor: "#cae3cd",
        fillOpacity: 1,
      },
    }).addTo(m);
    m.on("move resize", () => redraw((v) => v + 1));
    m.on("click", () => {
      pick("");
      setList(null);
    });
    setMap(m);
    function load() {
      const v = readVoyage(location.hash);
      setShared(v);
      pick(v?.uid || "");
    }
    window.addEventListener("hashchange", load);
    return () => {
      window.removeEventListener("hashchange", load);
      m.remove();
    };
  }, []);
  const routeKey = JSON.stringify(path);
  useEffect(() => {
    if (!map || !path) return;
    const layer = L.polyline(lineFor(path), {
      interactive: false,
      color: "#ffcd66",
      weight: 3,
      dashArray: "7 6",
    }).addTo(map);
    return () => {
      layer.remove();
    };
  }, [map, routeKey]);
  function choose(x) {
    pick(x.uid);
    setList(null);
    copy("");
    search("");
    map.setView(latlng(x.point), Math.max(map.getZoom(), x.port ? 5 : 3), {
      animate: false,
    });
  }
  const groups = [];
  if (map)
    for (const x of points) {
      const pt = map.latLngToContainerPoint(latlng(x.point));
      if (pt.x < 0 || pt.y < 0 || pt.x > innerWidth || pt.y > innerHeight)
        continue;
      const near = groups.find((g) => g.pt.distanceTo(pt) < 36);
      if (near) near.items.push(x);
      else groups.push({ pt, items: [x] });
    }
  const rows =
    list &&
    points.filter(
      (x) =>
        (list === "all" || list.includes(x.uid)) &&
        (x.name + " " + (x.owner || ""))
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
  async function share() {
    const link = linkFor(boat);
    try {
      await navigator.clipboard.writeText(link);
      copy("Voyage link copied. It follows this route only.");
    } catch {
      window.prompt("Copy this voyage link", link);
    }
  }
  return (
    <div className="chart">
      <div className="ocean" ref={canvas} />
      {map &&
        [
          ["NORTH ATLANTIC", -38, 41],
          ["SOUTH ATLANTIC", -18, -30],
          ["INDIAN OCEAN", 76, -27],
          ["PACIFIC OCEAN", -132, 6],
        ].map(([name, x, y]) => {
          const pt = map.latLngToContainerPoint([y, x]);
          return (
            <span
              key={name}
              className="oceanText"
              style={{ left: pt.x, top: pt.y }}
            >
              {name}
            </span>
          );
        })}
      {groups.map(({ pt, items }) => {
        const x =
          items.find((v) => v.uid === selected) ||
          items.find((v) => v.mine) ||
          items.find((v) => v.shared) ||
          items[0];
        const label = items.map((v) => v.name).join(", ");
        return (
          <button
            key={items[0].uid}
            style={{ left: pt.x, top: pt.y }}
            title={label}
            aria-label={label}
            className={
              "buoy " +
              (x.mine ? "mine" : x.port ? "port" : x.demo ? "demo" : "other")
            }
            onClick={() => {
              search("");
              copy("");
              if (items.length === 1) choose(x);
              else {
                pick("");
                setList(items.map((v) => v.uid));
              }
            }}
          >
            {x.port ? <Anchor /> : <Navigation />}
            {items.length > 1 && <em>{items.length}</em>}
            {(map.getZoom() > 4 || x.mine || x.shared) && (
              <strong>{x.name}</strong>
            )}
          </button>
        );
      })}
      <div className="chartbar">
        <button
          onClick={() => {
            pick("");
            search("");
            setList("all");
          }}
        >
          <Search /> {cities.length} ports · {vessels.length} yachts
        </button>
        <button title="3D globe" onClick={globe}>
          <Globe2 /> Globe
        </button>
      </div>
      <div className="chartTools">
        <button title="Zoom in" onClick={() => map.zoomIn()}>
          <Plus />
        </button>
        <button title="Zoom out" onClick={() => map.zoomOut()}>
          <Minus />
        </button>
        <button
          title="Find my yacht"
          onClick={() => choose(points.find((x) => x.uid === boat.uid))}
        >
          <LocateFixed />
        </button>
        <button title="Show whole world" onClick={() => fit(map)}>
          <Globe2 />
        </button>
      </div>
      <div className="legend">
        <span>● My fleet</span>
        <span>⚓ Ports</span>
        {solo ? (
          <button
            onClick={() => {
              toggle(!demo);
              setList(null);
            }}
          >
            {demo ? "☑" : "☐"} Simulated yachts
          </button>
        ) : (
          <span>● Players</span>
        )}
      </div>
      {(list || active) && (
        <aside className="chartDetail">
          <div className="head">
            <h2>
              {active?.name || (list === "all" ? "Explore" : "In this area")}
            </h2>
            <button
              aria-label="Close map details"
              onClick={() => {
                pick("");
                setList(null);
              }}
            >
              <X />
            </button>
          </div>
          {list && (
            <>
              <input
                placeholder="Search port, yacht or captain"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {rows.map((x) => (
                <button className="row" key={x.uid} onClick={() => choose(x)}>
                  {x.port ? <MapPin /> : <Ship />}
                  <span>
                    {x.name}
                    <small>
                      {x.port
                        ? "Port"
                        : (x.mine ? "Your yacht" : x.owner) +
                          " · " +
                          (x.end > now ? "To " : "At ") +
                          x.to}
                    </small>
                  </span>
                </button>
              ))}
              {!rows.length && <p>No matches</p>}
            </>
          )}
          {active && (
            <>
              <small>
                {active.point[1].toFixed(3)}° latitude ·{" "}
                {active.point[0].toFixed(3)}° longitude
              </small>
              {active.port ? (
                <>
                  <p>
                    {
                      fleet.filter(
                        (x) =>
                          x.to === active.name && Number.isInteger(x.berth),
                      ).length
                    }{" "}
                    of {capacity.toLocaleString()} berths assigned ·{" "}
                    {
                      vessels.filter((x) => x.to === active.name && x.end > now)
                        .length
                    }{" "}
                    inbound
                  </p>
                  {plan.distance > 0 ? (
                    <>
                      <p>
                        {boat.name} · {plan.distance.toFixed(1)} nm ·{" "}
                        {Math.floor((plan.end - now) / 3600000)} h{" "}
                        {Math.floor((plan.end - now) / 60000) % 60} min
                      </p>
                      <button
                        className="primary"
                        onClick={() => course(active.name)}
                      >
                        Plan course
                      </button>
                    </>
                  ) : (
                    <p>{boat.name} is here.</p>
                  )}
                </>
              ) : (
                <>
                  <p>
                    {active.mine ? "Your yacht" : active.owner} ·{" "}
                    {catalog[active.id].type}
                    <br />
                    {active.end > now
                      ? active.speed +
                        " kn to " +
                        active.to +
                        " · ETA " +
                        new Date(active.end).toUTCString()
                      : (active.moored ? "Docked · " : "At ") +
                        active.to +
                        (Number.isInteger(active.berth)
                          ? " · " + label(active.berth)
                          : "")}
                  </p>
                  {active.shared && (
                    <p>
                      Shared itinerary. Later course changes need a new link.
                    </p>
                  )}
                  {!active.demo && !active.shared && (
                    <button className="primary" onClick={() => focus(active)}>
                      View yacht
                    </button>
                  )}
                  {active.uid === boat.uid && (
                    <>
                      <button onClick={share}>
                        <Share2 /> Share voyage
                      </button>
                      <small>
                        {copied ||
                          "Includes yacht name, model, location and planned route."}
                      </small>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </aside>
      )}
    </div>
  );
}
