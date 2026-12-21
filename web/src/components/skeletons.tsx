/** Placeholders with the exact boxes of the content they stand in for, so nothing jumps. */
function Block(props: { w: number | string; h: number; r?: number | string; top?: number; bottom?: number }) {
  return (
    <span
      className="sk"
      style={{
        width: props.w,
        maxWidth: "100%",
        height: props.h,
        borderRadius: props.r,
        marginTop: props.top,
        marginBottom: props.bottom,
      }}
    />
  );
}

function Tiles() {
  return (
    <div className="tiles">
      {[64, 48].map((width) => (
        <div className="tile" key={width}>
          <Block w={width} h={12} top={2} bottom={2.25} />
          <Block w={110} h={24} top={2} bottom={1.5} />
        </div>
      ))}
    </div>
  );
}

export function RowsSkeleton() {
  return (
    <ul aria-hidden="true">
      {[0, 1].map((row) => (
        <li className="row" key={row}>
          <Block w={40} h={40} r="50%" />
          <span className="t">
            <Block w={72} h={14} />
            <Block w={96} h={12} />
          </span>
          <Block w={76} h={14} />
        </li>
      ))}
    </ul>
  );
}

export function SavingsSkeleton() {
  return (
    <>
      <section className="hero" role="status" aria-label="Loading your savings">
        <Block w={112} h={112} r="50%" top={16} bottom={8} />
        <Block w={130} h={14} top={12} bottom={2.25} />
        <Block w={170} h={64} r={16} top={12} bottom={4} />
        <Block w={200} h={14} top={10} bottom={2.25} />
        <Tiles />
        <Block w="100%" h={52} r={999} top={12} />
      </section>
      <section className="sec">
        <h2>History</h2>
        <RowsSkeleton />
      </section>
    </>
  );
}

export function HomeSkeleton() {
  return (
    <>
      <section className="hero" role="status" aria-label="Opening your wallet">
        <div className="hero-top" style={{ height: 46.75 }}>
          <div>
            <Block w={104} h={16} />
            <Block w={88} h={12} top={10} />
          </div>
          <Block w={44} h={44} r="50%" />
        </div>
        <Block w={92} h={14} top={20} bottom={2.25} />
        <Block w={150} h={48} r={16} top={12} bottom={4} />
        <div className="acts">
          {[0, 1, 2].map((button) => (
            <span className="act" key={button}>
              <Block w={56} h={56} r="50%" />
              <Block w={40} h={12} top={2} bottom={2.25} />
            </span>
          ))}
        </div>
        <Tiles />
      </section>
      <section className="sec">
        <h2>Recent activity</h2>
        <RowsSkeleton />
      </section>
    </>
  );
}
