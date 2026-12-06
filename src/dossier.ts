import { createCraftView } from './craft3d';
import { CRAFT_RADIUS, clockRate, orbitPeriod, orbitSpeed, RS_SECONDS } from './scene/orbit';

/** How the craft is put together, part by part, in the order the eye meets them from the nose back. */
const PARTS: [string, string][] = [
  ['Imager', 'Sunk a metre inside the nose. The hull runs past the lens and is its own hood, so nothing sticks out in front; stray disk light has to pass four rings of vanes to touch the glass.'],
  ['Origami sheet', 'Fourteen metres across, standing square to the line of sight behind the lens, so it can never enter the picture. Its front face is covered in cells lit by the inner disk.'],
  ['Collar', 'The hull is the hub of the fold pattern. Its six corners are the six fold roots, and the sheet is hinged to this ring rather than resting on the hull.'],
  ['Stays', 'Twelve thin wires tie the sheet’s six corners forward to the nose ring and back to the tail mast, like wheel spokes. A knock makes the sheet give and spring back instead of bending at the collar.'],
  ['Antenna face', 'The back of the sheet looks away from the hole, toward home. Its elements are steered electronically, so there is no dish.'],
  ['Shaded stern', 'Everything behind the sheet sits in its shadow: reaction wheels, propellant, radiator plates and four ion thrusters. They trim the orbit; they could never hold the craft still.'],
  ['Tail', 'A coilable mast on the same axis, carrying a magnetometer and two plasma-wave whiskers far from the craft’s own noise. The hole’s tide pulls it straight and steadies the craft.'],
];

const DEPLOY: [string, string][] = [
  ['Stowed', 'The sheet is wound round the hull’s six sides: a prism 3.6 m across and 5.6 m long.'],
  ['Unwind', 'A slow spin lets the arms swing out by themselves.'],
  ['Flatten', 'The creases open in sequence and the ring hinges lock. The pleats then stiffen the sheet like corrugation.'],
  ['In orbit', 'Fourteen metres across. The tail runs out behind, last.'],
];

/** What each craft carries: code, name, what it measures, and where that shows on this page ('' = nowhere). */
const PAYLOAD: [string, string, string, string][] = [
  ['WFI', 'Wide-field imager', 'One wide frame of the hole, the ring and the gas, in the colours an eye would see.', 'The picture itself'],
  ['SPM', 'Spectro-polarimeter', 'Splits the light of each point into a spectrum. The shift of its lines gives how fast the gas is coming or going.', 'The SPM view'],
  ['TIR', 'Thermal imager', 'Sees warmth instead of light, behind a mirror that passes heat and reflects the rest.', 'The TIR view'],
  ['XRM', 'X-ray monitor', 'Tiles round the rim of the sheet. Sees the cloud of very hot gas that hugs the hole, and the inner disk it lights.', 'The XRM view'],
  ['PHOT', 'Fast photometer', 'No picture at all, only the total brightness, a thousand readings a second.', 'The disk-light curve'],
  ['PWS', 'Plasma-wave sensor', 'Listens to the waves running through the thin gas round the craft, at the tail tip.', 'The sound and its scopes'],
  ['CLK', 'Clock experiment', 'Compares the craft’s clock with one far away. The gap is the hole’s gravity and the craft’s speed, measured directly.', 'The two clocks'],
  ['AST', 'Star trackers', 'Two small cameras on the top face that read the craft’s attitude from the stars.', 'Roll and pitch'],
  ['MAG', 'Magnetometer', 'The strength and direction of the magnetic field where the craft is.', ''],
  ['TGR', 'Tidal gradiometer', 'How much harder the hole pulls on the near end of the craft than the far end.', ''],
  ['DID', 'Impact detector', 'Thin films under the sheet’s cells that count and weigh whatever strikes it.', ''],
];

/** Real craft and experiments each idea is borrowed from. Dates and sizes are from their own agencies' pages. */
const LINEAGE: [string, string][] = [
  ['A sheet spun open', 'IKAROS (JAXA, 2010) spread a square sail 14 m on a side by spinning, with thin-film solar cells set into the membrane. It is the closest thing to Kestrel that has flown.'],
  ['The flasher fold', 'A JPL and Brigham Young University team built an origami “flasher” solar array in 2013–14: a 1.25 m scale model that wraps round its hub to about a ninth of that width.'],
  ['Power and antenna in one sheet', 'Caltech’s SSPD-1 (2023) unfolded a thin structure in orbit and beamed power from a flexible antenna array, steps toward sheets that collect sunlight on one face and transmit from the other.'],
  ['Hiding in the shield’s shadow', 'Parker Solar Probe (2018) keeps everything behind its heat shield; the Webb telescope (2021) keeps its optics on the cold side of a sunshield held taut by cables.'],
  ['A mast that springs from a can', 'Voyager’s magnetometers ride a coilable mast 13 m long, stowed in a canister at launch (1977). NuSTAR (2012) extended a 10 m mast of its own once in orbit.'],
  ['Sensors out on the tail', 'Voyager’s plasma-wave antennas and Parker’s field sensors stand well clear of the spacecraft for the same reason: to hear the plasma and not the craft.'],
  ['Steadied by the tide', 'Gravity-gradient satellites of the 1960s kept one face to the Earth by trailing a long boom, with no fuel spent.'],
  ['Ion engines', 'Hayabusa (2003) and Dawn (2007) crossed the solar system on them. They push gently for years, which suits trimming an orbit and nothing more.'],
];

const SPEC: [string, string][] = [
  ['Stowed', 'Prism 3.6 m across, 5.6 m long'],
  ['Deployed', '14 m sheet · 5.6 m hull · 4.4 m tail'],
  ['Imager', '68° field · 35 mm equivalent'],
  ['Power', 'Cells on the sheet’s front, lit by the inner disk'],
  ['Link', 'Antenna elements on the sheet’s back, long-wave tail'],
  ['Rigging', '12 stays, corners to nose ring and tail mast'],
  ['Attitude', 'Wheels inside, thrusters at the stern, tide on the tail'],
];

/** One row per craft, reckoned from the same orbit model the picture uses. */
function fleet(): string {
  const row = (name: string, orbit: string, r: number | null): string => {
    if (r === null) return `<tr><td>${name}</td><td>${orbit}</td><td colspan="4">stretched between the two</td></tr>`;
    const hours = (orbitPeriod(r) * RS_SECONDS) / 3600;
    return `<tr><td>${name}</td><td>${orbit}</td><td>${r.toFixed(2)} rs</td><td>${hours.toFixed(0)} h</td><td>${orbitSpeed(r).toFixed(2)} c</td><td>×${clockRate(r).toFixed(3)}</td></tr>`;
  };
  return (
    '<table class="fleet"><thead><tr><th>Craft</th><th>Orbit</th><th>Radius</th><th>Period</th><th>Speed</th><th>Clock</th></tr></thead><tbody>' +
    row('SLV-1', 'Arc', CRAFT_RADIUS.arc) +
    row('SLV-2', 'Limb', CRAFT_RADIUS.limb) +
    row('SLV-3', 'Transfer', null) +
    '</tbody></table>'
  );
}

/**
 * The craft's design notes, as a sheet laid over the picture. It tells the
 * setting behind the card: how the craft is built, how it unfolds, and which
 * instrument is behind each thing the page shows.
 * The drawing at its head is the card's craft again, this time as a model
 * that can be turned by dragging.
 */
export function createDossier(): { open(): void } {
  const list = (rows: [string, string][], numbered = false): string =>
    rows.map(([name, text], i) => `<div><dt>${numbered ? `<b>${i + 1}</b>` : ''}${name}</dt><dd>${text}</dd></div>`).join('');

  const dialog = document.createElement('dialog');
  dialog.id = 'dossier';
  dialog.innerHTML =
    '<header><div><h2>Kestrel</h2><p class="label">Observer craft · design notes</p></div>' +
    '<button type="button" class="close label" aria-label="Close">Close</button></header>' +
    '<div class="body">' +
    '<div class="lead"><figure><figcaption class="label">Drag to turn · scroll to zoom · double-click to reset</figcaption></figure>' +
    '<div><p>One folded sheet and one sealed hull. The craft leaves as a prism small enough to carry, then unwinds a fourteen-metre origami sheet around its own waist that is its shield, its power plant and its antenna at once. Nothing else sticks out except a single tail, and the hole’s own tide keeps that pointed.</p>' +
    '<p>Three were built. None of them hovers, since nothing could at this range: each one orbits, and the picture on this page is drawn from its moving seat, so the hole stands still and the sky turns.</p>' +
    `${fleet()}</div></div>` +
    `<section><h3 class="label">How it is built</h3><dl class="parts">${list(PARTS)}</dl></section>` +
    '<section><h3 class="label">The fold</h3><p>The spiral creases bounce off each ring like light off a mirror, and at every joint three folds go one way and one the other. Those are the two conditions for a pattern to fold flat, and the crease positions are solved to meet them. Lens, hull, sheet and tail share one line through the centre of mass, so neither thrust nor tide can twist the craft.</p>' +
    `<dl class="steps">${list(DEPLOY, true)}</dl></section>` +
    '<section><h3 class="label">What it carries</h3><table class="payload"><tbody>' +
    PAYLOAD.map(([code, name, what, shown]) => `<tr><th>${code}</th><td><b>${name}</b>${what}</td><td class="label">${shown}</td></tr>`).join('') +
    '</tbody></table></section>' +
    '<section><h3 class="label">Lineage</h3><p>No craft like this has flown, and none has been near a black hole. But almost every part of it has a real ancestor.</p>' +
    `<dl class="parts">${list(LINEAGE)}</dl>` +
    '<p class="note">What is invented: one sheet doing three jobs at once, and thin film and wire surviving the tide and a fifth of the speed of light this close in.</p></section>' +
    `<section><h3 class="label">Specification</h3><dl class="spec">${list(SPEC)}</dl></section>` +
    '</div>';
  dialog.querySelector('figure')!.prepend(createCraftView());
  document.body.append(dialog);

  dialog.querySelector('.close')!.addEventListener('click', () => dialog.close());
  // A click on the dimmed surround, outside the sheet itself, closes it.
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  return {
    open: () => {
      if (dialog.open) return;
      dialog.showModal();
      dialog.querySelector('.body')!.scrollTop = 0;
    },
  };
}
