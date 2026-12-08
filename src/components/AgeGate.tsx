export function AgeGate({ onConfirm }: { onConfirm: () => void }) {
  return (
    <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-h">
      <div className="gate-card">
        <img src="/logo.png" alt="" />
        <h1 id="gate-h">Adults only</h1>
        <p>
          These stories contain explicit dark romance, mature themes and intense encounters.<br /><br />
          <strong>You must be 18 or older to enter.</strong>
        </p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn btn-primary" onClick={onConfirm} autoFocus>I’m 18 or older — enter</button>
          <a className="btn btn-ghost" href="https://google.com">Leave</a>
        </div>
      </div>
    </div>
  );
}
