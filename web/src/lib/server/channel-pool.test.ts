import { expect, it } from "vitest";
import { ChannelPool } from "./channel-pool";

it("never gives the same channel to two requests at once", async () => {
  const pool = new ChannelPool(["a", "b", "c"]);
  const inUse = new Set<string>();
  let mostAtOnce = 0;
  const done = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      pool.use(async (channel) => {
        expect(inUse.has(channel)).toBe(false);
        inUse.add(channel);
        mostAtOnce = Math.max(mostAtOnce, inUse.size);
        await new Promise((resolve) => setTimeout(resolve, i % 4));
        inUse.delete(channel);
        return i;
      }),
    ),
  );
  expect(done).toHaveLength(20);
  expect(mostAtOnce).toBe(3);
});

it("gives a channel back after a failure", async () => {
  const pool = new ChannelPool(["only"]);
  await expect(pool.use(async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
  await expect(pool.use(async (channel) => channel)).resolves.toBe("only");
});
