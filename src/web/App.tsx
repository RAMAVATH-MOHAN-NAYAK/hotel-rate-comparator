import { useEffect, useRef, useState, type FormEvent } from 'react';
import { addCalendarDays, bookingToday, isCalendarDate } from '../shared/dates';
import { behaviors, searchSchema, type ApiError, type Behavior, type SearchInput, type SearchResult, type SupplierReport } from '../shared/contracts';

type State =
  | { kind: 'idle' }
  | { kind: 'loading'; input: SearchInput }
  | { kind: 'success'; result: SearchResult; input: SearchInput; elapsed: number }
  | { kind: 'error'; message: string; reports?: SupplierReport[] }
  | { kind: 'canceled' };

const behaviorLabels: Record<Behavior, string> = {
  normal: 'Respond normally', slow: 'Slow response (8s)', timeout: 'No timely response (30s)',
  empty: 'No hotels', error: 'Server error (503)', 'retry-twice': 'Fail twice, then succeed',
};

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const shortDate = (date: string) => new Intl.DateTimeFormat('en-US',{month:'short', day:'numeric', timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
const nights = (input: SearchInput) => (Date.parse(input.checkOut)-Date.parse(input.checkIn))/86_400_000;

function ProviderReports({ reports }: { reports: SupplierReport[] }) {
  return <div className="providers" aria-label="Supplier responses">
    {reports.map(report => {
      const hotels = 'hotels' in report ? report.hotels : [];
      const price = hotels.length ? Math.min(...hotels.map(h=>h.price)) : null;
      const label = {success:'Available', empty:'No inventory', timeout:'Timed out', error:'Unavailable'}[report.status];
      return <article className="provider" key={report.supplier}>
        <div className="provider-top">
          <span className="source-icon">{report.supplier}</span>
          <div><strong>Supplier {report.supplier}</strong><span className={'provider-status '+report.status}><span className="status-dot"/>{label}</span></div>
          {price !== null && <strong className="provider-price">{money.format(price)}</strong>}
        </div>
        <p>{'hotels' in report ? `${hotels.length} ${hotels.length===1?'hotel':'hotels'} returned · ${report.attempts} ${report.attempts===1?'attempt':'attempts'}` : report.message}</p>
      </article>;
    })}
  </div>;
}

export default function App() {
  const [city,setCity] = useState('');
  const [checkIn,setCheckIn] = useState(()=>addCalendarDays(bookingToday(),1));
  const [checkOut,setCheckOut] = useState(()=>addCalendarDays(bookingToday(),3));
  const [a,setA] = useState<Behavior>('normal');
  const [b,setB] = useState<Behavior>('normal');
  const [rates,setRates] = useState<SearchInput['simulation']['rates']>('balanced');
  const [state,setState] = useState<State>({kind:'idle'});
  const controller = useRef<AbortController | null>(null);
  const busy = state.kind==='loading';
  const today = bookingToday();
  const earliestCheckOut = addCalendarDays(isCalendarDate(checkIn) && checkIn >= today ? checkIn : today, 1);
  // Do not leave a successful quote visible beside newly edited search criteria.
  const clearResult = () => setState({kind:'idle'});

  useEffect(()=>()=>controller.current?.abort(),[]);

  function cancel() {
    const active = controller.current;
    controller.current = null;
    active?.abort();
    setState({kind:'canceled'});
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (controller.current) return;
    const input = searchSchema.safeParse({city, checkIn, checkOut, simulation:{A:a,B:b,rates}});
    if (!input.success) {
      setState({kind:'error',message:input.error.issues[0]?.message ?? 'Check your search details.'});
      return;
    }
    const request = new AbortController();
    controller.current = request;
    setState({kind:'loading',input:input.data});
    const began = performance.now();
    try {
      const response = await fetch('/api/search-hotels',{
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(input.data), signal:request.signal,
      });
      const data: SearchResult | ApiError = await response.json();
      if(controller.current!==request) return;
      if(!response.ok || 'error' in data) {
        setState({kind:'error',message:'error' in data?data.error.message:'The search could not complete.',reports:'error' in data?data.error.reports:undefined});
        return;
      }
      setState({kind:'success',result:data,input:input.data,elapsed:(performance.now()-began)/1000});
    } catch {
      if(controller.current===request) setState({kind:'error',message:'Could not connect to the search service. Please try again.'});
    } finally {
      if(controller.current===request) controller.current=null;
    }
  }

  return <div className="shell">
    <header className="site-header">
      <a className="wordmark" href="/" aria-label="Hotel rate comparator home"><span className="brand-mark" aria-hidden="true"><span/><span/><span/></span>stay<span className="brand-accent">check.</span></a>
      <span className="header-note"><span className="status-dot"/> Mock supplier demo</span>
    </header>
    <main>
      <section className="intro">
        <div className="eyebrow"><span/> HOTEL RATE COMPARATOR</div>
        <h1>Find the better stay.<br/><span>Pay the better rate.</span></h1>
        <p>Search two suppliers in one request. We'll compare the available offers and find the lowest total price for your stay.</p>
      </section>
      <div className="workspace">
        <section className="search-card panel" aria-labelledby="search-title">
          <div className="section-label">YOUR SEARCH</div>
          <h2 id="search-title">Where are you headed?</h2>
          <form onSubmit={submit} noValidate>
            <label htmlFor="city">Destination</label>
            <input id="city" value={city} onChange={e=>{setCity(e.target.value);clearResult();}} placeholder="e.g. Goa, Jaipur, Mumbai" autoComplete="off" disabled={busy} maxLength={80} required />
            <div className="date-row">
              <div><label htmlFor="check-in">Check-in</label><input id="check-in" type="date" value={checkIn} min={today} onChange={e=>{setCheckIn(e.target.value);clearResult();}} disabled={busy} required /></div>
              <div><label htmlFor="check-out">Check-out</label><input id="check-out" type="date" value={checkOut} min={earliestCheckOut} onChange={e=>{setCheckOut(e.target.value);clearResult();}} disabled={busy} required /></div>
            </div>
            <button className="primary" type="submit" disabled={busy}>{busy?'Searching…':'Compare hotel rates'} <span aria-hidden="true">{busy?'':'→'}</span></button>
            {busy && <button type="button" className="cancel" onClick={cancel}>Cancel search</button>}
            <details className="simulation">
              <summary><span><span className="settings-symbol" aria-hidden="true">⚙</span> Supplier simulation</span><span className="chevron" aria-hidden="true">+</span></summary>
              <p>Try delays, outages and retries without contacting real suppliers.</p>
              <div className="simulation-fields">
                <div><label htmlFor="provider-a">Supplier A</label><select id="provider-a" value={a} onChange={e=>{setA(e.target.value as Behavior);clearResult();}} disabled={busy}>{behaviors.map(x=><option value={x} key={x}>{behaviorLabels[x]}</option>)}</select></div>
                <div><label htmlFor="provider-b">Supplier B</label><select id="provider-b" value={b} onChange={e=>{setB(e.target.value as Behavior);clearResult();}} disabled={busy}>{behaviors.map(x=><option value={x} key={x}>{behaviorLabels[x]}</option>)}</select></div>
                <div><label htmlFor="rates">Rate scenario</label><select id="rates" value={rates} onChange={e=>{setRates(e.target.value as SearchInput['simulation']['rates']);clearResult();}} disabled={busy}><option value="balanced">Default rates</option><option value="a-cheaper">Supplier A cheaper</option><option value="b-cheaper">Supplier B cheaper</option><option value="tie">Equal rates</option></select></div>
              </div>
            </details>
          </form>
          <div className="search-foot"><span aria-hidden="true">⏱</span> Each supplier has a 5-second search budget.</div>
        </section>
        <section className="result-section" aria-labelledby="results-title" aria-busy={busy}>
          <div className="result-heading"><div><div className="section-label">COMPARISON</div><h2 id="results-title">Search results</h2></div>{state.kind==='success' && <span className="elapsed">{state.elapsed.toFixed(1)}s elapsed</span>}</div>
          <div aria-live="polite" aria-atomic="true">
            {state.kind==='idle' && <div className="empty-panel panel"><div className="illustration" aria-hidden="true"><span className="sheet first"><i/><i/><i/></span><span className="sheet second"><i/><i/><i/></span><span className="search-icon"/></div><h3>Your next stay starts here.</h3><p>Enter a destination and travel dates to see the best available offer from our two mock suppliers.</p></div>}
            {state.kind==='loading' && <div className="empty-panel panel"><div className="loader" aria-hidden="true"/><h3>Comparing rates for {state.input.city}…</h3><p>Both suppliers are being queried in parallel. Slower responses are canceled after the search budget expires.</p></div>}
            {state.kind==='canceled' && <div className="empty-panel panel"><span className="state-symbol">×</span><h3>Search canceled</h3><p>Your request was stopped. You can start a new comparison whenever you're ready.</p></div>}
            {state.kind==='error' && <><div className="empty-panel panel error-panel" role="alert"><span className="state-symbol">!</span><h3>Couldn't complete your search</h3><p>{state.message}</p></div>{state.reports && <ProviderReports reports={state.reports}/>}</>}
            {state.kind==='success' && <>
              <p className="search-summary">{state.input.city} <span>·</span> {shortDate(state.input.checkIn)}–{shortDate(state.input.checkOut)} <span>·</span> {nights(state.input)} {nights(state.input)===1?'night':'nights'}</p>
              {state.result.partial && <div className="partial-note" role="status">Some suppliers could not respond. The comparison reflects available results only.</div>}
              {state.result.best ? <article className="best-card">
                <div className="best-label"><span aria-hidden="true">✓</span> LOWEST AVAILABLE RATE</div>
                <div className="best-content"><div><h3>{state.result.best.name}</h3><p>Provided by Supplier {state.result.best.supplier}</p></div><div className="best-price"><strong>{money.format(state.result.best.price)}</strong><span>USD · total stay</span></div></div>
              </article> : <div className="empty-panel panel no-result"><span className="state-symbol">–</span><h3>No hotels found</h3><p>Try another destination, date range or supplier simulation.</p></div>}
              <h3 className="breakdown-title">Supplier breakdown</h3><ProviderReports reports={state.result.reports}/>
            </>}
          </div>
        </section>
      </div>
      <footer><span>Mock hotel inventory · illustrative USD rates</span><span>Orchestrated with Temporal</span></footer>
    </main>
  </div>;
}
