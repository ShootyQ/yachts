import Fastify from "fastify";
import files from "@fastify/static";
import { Server } from "socket.io";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import Stripe from "stripe";
import pg from "pg";
import { createClient } from "@supabase/supabase-js";
import { catalog } from "./game.js";
import { engine, check } from "./engine.js";
const env = process.env,
  app = Fastify({ bodyLimit: 65536 }),
  io = new Server(app.server);
io.on("connection", (socket) => {
  const broadcast = () => io.emit("online", io.of("/").sockets.size);
  broadcast();
  socket.on("disconnect", broadcast);
});
const auth =
  env.SUPABASE_URL && createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);
const stripe = env.STRIPE_SECRET_KEY && new Stripe(env.STRIPE_SECRET_KEY);
if (stripe && (!env.STRIPE_WEBHOOK_SECRET || !env.ORIGIN || !auth))
  throw Error("Configure auth, webhook and origin");
if (env.NODE_ENV === "production" && (!auth || !stripe || !env.DATABASE_URL))
  throw Error("Missing production services");
const sql = env.DATABASE_URL
  ? new pg.Client({ connectionString: env.DATABASE_URL })
  : null;
if (sql) await sql.connect();
const db = sql ? null : new DatabaseSync(env.DB || "fleet.db");
const init =
  "CREATE TABLE IF NOT EXISTS world(id integer primary key, data text)";
if (sql) await sql.query(init);
else db.exec(init);
let w = JSON.parse(
  (sql
    ? (await sql.query("select data from world")).rows[0]
    : db.prepare("select data from world").get()
  )?.data || '{"users":{},"shows":{},"orders":{},"issued":{}}',
);
let chain = Promise.resolve();
function transaction(fn) {
  const job = chain.then(async () => {
    const before = JSON.stringify(w);
    try {
      const result = await fn();
      const after = JSON.stringify(w);
      if (before !== after) {
        if (sql)
          await sql.query(
            "insert into world values(1,$1) on conflict(id) do update set data=excluded.data",
            [after],
          );
        else db.prepare("insert or replace into world values(1,?)").run(after);
        io.emit("change");
      }
      return result;
    } catch (e) {
      w = JSON.parse(before);
      throw e;
    }
  });
  chain = job.catch(() => {});
  return job;
}
async function checkout(order, d) {
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    metadata: { order },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: d.price,
          product_data: { name: d.name + " • Virtual yacht" },
        },
      },
    ],
    success_url: env.ORIGIN,
    cancel_url: env.ORIGIN,
  });
  return session;
}
app.register(files, { root: import.meta.dirname + "/dist" });
app.get("/config", async () => ({
  url: env.SUPABASE_URL,
  key: env.SUPABASE_ANON_KEY,
  pay: !!stripe,
}));
app.post("/api", async (req) => {
  const token = req.headers.authorization?.slice(7);
  check(token?.length >= 32);
  const key = auth
    ? (await auth.auth.getUser(token)).data.user?.id
    : createHash("sha256").update(token).digest("hex");
  check(key, "Sign in again");
  return transaction(() =>
    engine(w, stripe ? checkout : null).act(key, req.body),
  );
});
if (stripe)
  app.register(async (a) => {
    a.addContentTypeParser(
      "application/json",
      { parseAs: "buffer" },
      (_, body, done) => done(null, body),
    );
    a.post("/webhook", async (req) => {
      const event = stripe.webhooks.constructEvent(
        req.body,
        req.headers["stripe-signature"],
        env.STRIPE_WEBHOOK_SECRET,
      );
      return transaction(() => {
        const s = event.data.object,
          k = s.metadata?.order,
          o = w.orders[k];
        if (o && !o.done && o.session === s.id) {
          if (event.type === "checkout.session.expired") delete w.orders[k];
          if (
            event.type === "checkout.session.completed" &&
            s.payment_status === "paid"
          ) {
            check(
              s.amount_total === catalog[o.id].price && s.currency === "usd",
            );
            engine(w).grant(w.users[o.key], o.id, o.to);
            o.done = true;
          }
        }
        return {};
      });
    });
  });
await app.listen({ port: Number(env.PORT || 3000), host: "0.0.0.0" });
