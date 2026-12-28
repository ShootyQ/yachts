import { allocate, verify } from "./marina.js";
import { ports, catalog, summer, position, route } from "./game.js";
const randomUUID = () => crypto.randomUUID();
const day = 86400000,
  keys = Object.keys(ports);
export function check(ok, message = "Action unavailable") {
  if (!ok) throw Object.assign(Error(message), { statusCode: 400 });
}
export function engine(w, checkout) {
  function grant(u, id, to) {
    const d = catalog[id],
      serial = (w.issued[id] || 0) + 1;
    check(!d.cap || serial <= d.cap, "Sold out");
    w.issued[id] = serial;
    const boat = {
      uid: randomUUID(),
      id,
      serial,
      to,
      name: d.name,
      speed: d.speed,
      color: "#ffffff",
      created: Date.now(),
      visited: [to],
      mileage: 0,
      longitude: 0,
      awards: [],
      log: [],
    };
    u.fleet.push(boat);
    return boat;
  }
  function advance(b, t, redirect = false) {
    const s = position(b, t);
    if (!b.end || (!redirect && !s.arrived)) return;
    b.mileage += s.miles;
    const line = s.arrived ? b.path : [...b.path.slice(0, s.i + 1), s.point];
    for (let i = 1; i < line.length; i++) {
      const diff = ((line[i][0] - line[i - 1][0] + 540) % 360) - 180;
      b.longitude += diff;
      if (Math.abs(b.longitude) > 359.9) b.circle = true;
    }
    b.log.push({
      to: b.to,
      time: Math.min(t, b.end),
      miles: s.miles,
      redirect: !s.arrived,
    });
    if (s.arrived) {
      if (b.path.some((p) => p[0] === -32) && b.path.some((p) => p[0] === -72))
        b.atlantic = true;
      if (!b.visited.includes(b.to)) b.visited.push(b.to);
      delete b.path;
      delete b.end;
      delete b.distance;
    }
  }
  function update(t) {
    for (const u of Object.values(w.users))
      for (const b of u.fleet) advance(b, t);
    for (const e of Object.values(w.shows))
      if (!e.closed && t >= e.start + day) {
        e.closed = true;
        const scores = Object.values(e.votes);
        const win = e.entries
          .slice()
          .sort(
            (a, b) =>
              scores.filter((x) => x === b).length -
              scores.filter((x) => x === a).length,
          )[0];
        if (scores.length)
          for (const u of Object.values(w.users))
            for (const b of u.fleet)
              if (b.uid === win)
                b.awards.push(
                  e.port + " " + new Date(e.start).toISOString().slice(0, 10),
                );
      }
  }
  function events(t) {
    const list = [];
    for (
      let i = Math.floor(t / day / 7);
      i <= Math.floor(t / day / 7) + 6;
      i++
    ) {
      const start = (i * 7 + 2) * day + 12 * 3600000;
      if (start + day <= t) continue;
      const e = w.shows[start] || {
        start,
        port: keys[i % keys.length],
        entries: [],
        votes: {},
      };
      list.push(e);
    }
    return list;
  }
  async function act(key, request) {
    const { action, uid, to, id, name, color, start } = request,
      t = Date.now();
    update(t);
    let u = w.users[key];
    if (!u && action === "join") {
      check(keys.includes(to));
      u = w.users[key] = {
        publicId: randomUUID(),
        name: "Captain " + randomUUID().slice(0, 5),
        fleet: [],
      };
      grant(u, 0, to);
    }
    allocate(Object.values(w.users).flatMap((u) => u.fleet));
    const shows = events(t);
    w.first ??= shows.find((e) => e.start > t + 30 * day).start;
    if (action === "state")
      return {
        t,
        first: w.first,
        me: u?.publicId,
        users: Object.values(w.users),
        issued: w.issued,
        shows: shows.map(({ votes, ...e }) => ({
          ...e,
          voted: votes[key],
          votes: Object.values(votes),
        })),
      };
    check(u);
    const b = u.fleet.find((x) => x.uid === uid);
    if (action === "dock") {
      check(
        b &&
          !b.end &&
          b.to === to &&
          Number.isInteger(b.berth) &&
          request.berth === b.berth &&
          verify(b.berth, request.inputs),
        "Return to your assigned berth at low speed",
      );
      b.moored = true;
    }
    if (action === "sail") {
      check(b && keys.includes(to) && (b.end || to !== b.to));
      check(
        !shows.some((e) => e.entries.includes(uid)),
        "Registered for a show",
      );
      const trip = route(b, to, t);
      advance(b, t, true);
      delete b.berth;
      delete b.moored;
      Object.assign(b, trip);
    }
    if (action === "edit") {
      check(
        b &&
          typeof name === "string" &&
          name.trim() &&
          name.length <= 24 &&
          /^#[0-9a-f]{6}$/i.test(color),
      );
      Object.assign(b, { name: name.trim(), color });
    }
    if (action === "buy") {
      const d = catalog[id];
      check(Number.isInteger(id) && id > 0 && d && keys.includes(to));
      check(!d.season || summer(t), "Summer only");
      check(!u.fleet.some((b) => b.id === id), "Already owned");
      if (d.reward)
        check(
          u.fleet.some(
            (b) =>
              [
                b.atlantic,
                b.mileage >= 100000,
                b.awards.length,
                b.circle,
                b.visited.length >= 25,
                b.founder,
              ][id - 20],
          ),
          "Achievement required",
        );
      const pending = Object.values(w.orders).filter(
        (o) => o.id === id && !o.done,
      );
      check(!pending.some((o) => o.key === key), "Checkout pending");
      check(!d.cap || (w.issued[id] || 0) + pending.length < d.cap, "Sold out");
      if (checkout && d.price) {
        const order = randomUUID();
        const session = await checkout(order, d);
        w.orders[order] = { key, id, to, session: session.id };
        return { url: session.url };
      }
      return grant(u, id, to);
    }
    if (["enter", "vote"].includes(action)) {
      const e = shows.find((e) => e.start === start);
      check(e);
      if (action === "enter") {
        check(
          b &&
            !b.end &&
            b.to === e.port &&
            t >= start - day &&
            t < start &&
            !e.entries.some((x) => u.fleet.some((y) => y.uid === x)),
          "Enter at the marina within 24 hours before opening",
        );
        e.entries.push(uid);
        if (e.start === w.first) b.founder = true;
      } else {
        check(t >= start && !e.votes[key] && !b && e.entries.includes(uid));
        e.votes[key] = uid;
      }
      w.shows[start] = e;
    }
    return {};
  }
  return { act, grant };
}
