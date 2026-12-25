import { useEffect, useRef, useState } from 'react';
import Dialog, { DialogHeader } from './Dialog';
import { drawFullLogo, drawLogo, exportFullLogo, exportLogo, fillZoom, logoAdvice, placeLogo, startingZoom } from '../utils/organisationImage';

const STAGE = 264;
const BACKGROUNDS = [['#ffffff', 'White'], ['#1b2456', 'Navy'], ['#0f172a', 'Black']];

/** Redraws whenever the paint function changes, so previews always match the stage. */
function Painted({ paint, ...props }) {
  const canvas = useRef(null);
  useEffect(() => { paint(canvas.current); }, [paint]);
  return <canvas ref={canvas} aria-hidden="true" {...props} />;
}

function Choice({ pressed, onClick, title, children }) {
  return <button type="button" aria-pressed={pressed} onClick={onClick}><strong>{title}</strong><small>{children}</small></button>;
}

/** Prepares a chosen image as a full logo or a square icon. Nothing is stored until the page itself is saved. */
export default function LogoEditor({ image, name, onApply, onClose }) {
  const { width, height } = image;
  const [style, setStyle] = useState(image.looksLikeLogo ? 'full' : 'icon');
  const [view, setView] = useState(() => ({ zoom: startingZoom(width, height), x: 0, y: 0 }));
  const [background, setBackground] = useState(BACKGROUNDS[0][0]);
  const [error, setError] = useState('');
  const drag = useRef(null);

  const full = style === 'full';
  const fill = fillZoom(width, height);
  const maxZoom = fill * 3;
  const advice = logoAdvice(image, full);
  const box = placeLogo(width, height, view);
  const showsBackground = image.looksLikeLogo || box.w < 0.999 || box.h < 0.999;
  const paint = full ? canvas => drawFullLogo(canvas, 480, image) : canvas => drawLogo(canvas, STAGE * 2, image, view, background);

  const paintSmall = full ? canvas => drawFullLogo(canvas, 220, image) : canvas => drawLogo(canvas, 128, image, view, background);

  function change(next) {
    setView(previous => {
      const merged = { ...previous, ...next(previous) };
      merged.zoom = Math.max(0.5, Math.min(maxZoom, merged.zoom));
      const placed = placeLogo(width, height, merged);
      return { zoom: merged.zoom, x: placed.x, y: placed.y };
    });
  }

  function onPointerMove(event) {
    if (!drag.current) return;
    const side = event.currentTarget.getBoundingClientRect().width;
    const dx = (event.clientX - drag.current.x) / side, dy = (event.clientY - drag.current.y) / side;
    drag.current = { x: event.clientX, y: event.clientY };
    change(previous => ({ x: previous.x + dx, y: previous.y + dy }));
  }

  function onKeyDown(event) {
    const step = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[event.key];
    if (!step) return;
    event.preventDefault();
    change(previous => ({ x: previous.x + step[0], y: previous.y + step[1] }));
  }

  function apply() {
    try {
      onApply(full ? exportFullLogo(image) : exportLogo(image, view, background));
    } catch (failure) {
      setError(failure.message);
    }
  }

  const mode = Math.abs(view.zoom - fill) < 0.005 ? 'fill' : Math.abs(view.zoom - 1) < 0.005 ? 'fit' : '';

  return (
    <Dialog onClose={onClose} className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div className="crm-dialog-surface crm-panel lg-editor bg-white w-full max-w-2xl border border-stroke shadow-xl">
        <DialogHeader>
          <div>
            <h2>Adjust logo</h2>
            <p className="text-sm">{full ? 'Empty space around the logo is removed for you.' : 'Drag the image to position it.'}</p>
          </div>
        </DialogHeader>
        <div className="lg-body">
          <div className="lg-stage-column">
            {full ? <div className="lg-stage is-full"><Painted paint={paint} /></div> : (
              <Painted paint={paint} className="lg-stage" tabIndex={0} role="img" aria-hidden={undefined}
                aria-label="Logo position. Use the arrow keys to move the image."
                onKeyDown={onKeyDown}
                onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); drag.current = { x: event.clientX, y: event.clientY }; }}
                onPointerMove={onPointerMove}
                onPointerUp={() => { drag.current = null; }}
                onPointerCancel={() => { drag.current = null; }} />
            )}
            <p className={`lg-advice ${advice.ok ? 'is-ok' : ''}`} role="status">{advice.text}</p>
          </div>
          <div className="lg-controls">
            <div>
              <span className="lg-label" id="logo-style-label">Style</span>
              <div className="lg-choices" role="group" aria-labelledby="logo-style-label">
                <Choice pressed={full} onClick={() => setStyle('full')} title="Full logo">Your logo as it is, with its own company name.</Choice>
                <Choice pressed={!full} onClick={() => setStyle('icon')} title="Icon">A square symbol next to the organisation name.</Choice>
              </div>
            </div>
            {!full && fill > 1.05 && (
              <div>
                <span className="lg-label" id="logo-fit-label">Fit</span>
                <div className="lg-choices" role="group" aria-labelledby="logo-fit-label">
                  <Choice pressed={mode === 'fill'} onClick={() => change(() => ({ zoom: fill, x: 0, y: 0 }))} title="Fill the square">Edges are cropped.</Choice>
                  <Choice pressed={mode === 'fit'} onClick={() => change(() => ({ zoom: 1, x: 0, y: 0 }))} title="Show whole image">Space is left around it.</Choice>
                </div>
              </div>
            )}
            {!full && (
              <label className="lg-label">
                Size
                <input type="range" min="0.5" max={maxZoom} step="0.01" value={view.zoom} aria-valuetext={`${Math.round(view.zoom * 100)}%`}
                  onChange={event => { const zoom = Number(event.target.value); change(() => ({ zoom })); }} />
              </label>
            )}
            {!full && showsBackground && (
              <div>
                <span className="lg-label" id="logo-background-label">Background</span>
                <div className="lg-swatches" role="group" aria-labelledby="logo-background-label">
                  {BACKGROUNDS.map(([value, label]) => (
                    <button key={value} type="button" aria-label={label} title={label} aria-pressed={background === value} style={{ background: value }} onClick={() => setBackground(value)} />
                  ))}
                  <label className="lg-custom" title="Choose another colour">
                    <input type="color" value={background} onChange={event => setBackground(event.target.value)} aria-label="Choose another background colour" />
                    Custom
                  </label>
                </div>
              </div>
            )}
            <div>
              <span className="lg-label">Preview</span>
              <div className="lg-previews">
                <figure className="lg-preview">
                  {full
                    ? <div className="lg-preview-surface is-menu-full"><div><Painted paint={paintSmall} /></div></div>
                    : <div className="lg-preview-surface is-menu"><Painted paint={paintSmall} style={{ width: 38, height: 38 }} /><span>{name}</span></div>}
                  <figcaption>Menu</figcaption>
                </figure>
                <figure className="lg-preview">
                  {full
                    ? <div className="lg-preview-surface is-signin-full"><Painted paint={paintSmall} /></div>
                    : <div className="lg-preview-surface is-signin"><Painted paint={paintSmall} style={{ width: 64, height: 64 }} /><span>{name}</span></div>}
                  <figcaption>Sign-in page</figcaption>
                </figure>
              </div>
            </div>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          </div>
        </div>
        <footer className="lg-footer">
          <button type="button" className="btn-brand-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-brand-primary" onClick={apply}>Use this logo</button>
        </footer>
      </div>
    </Dialog>
  );
}
