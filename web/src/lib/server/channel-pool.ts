/** Lends each channel to one request at a time. Further requests wait in line. */
export class ChannelPool<T> {
  private readonly free: T[];
  private readonly waiting: ((channel: T) => void)[] = [];

  constructor(channels: T[]) {
    this.free = [...channels];
  }

  async use<R>(work: (channel: T) => Promise<R>): Promise<R> {
    const channel =
      this.free.shift() ?? (await new Promise<T>((resolve) => this.waiting.push(resolve)));
    try {
      return await work(channel);
    } finally {
      const next = this.waiting.shift();
      if (next) next(channel);
      else this.free.push(channel);
    }
  }
}
