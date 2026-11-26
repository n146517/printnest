import { Component, ElementRef, OnDestroy, OnInit, ViewChild, input, output, signal, AfterViewChecked } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface Layer { id: number; type: 'logo' | 'image' | 'text' | 'name' | 'shape'; x: number; y: number; w: number; base?: number; rot: number; text?: string; font?: number; color?: string; shape?: string; curved?: boolean; src?: string; preset?: string; }
export interface DesignState {
  original: File; logoUrl: string; companyName: string; colourValueId: number | null; colourImage: string; printColour: 'full' | 'white' | 'black' | 'auto';
  removeBg: boolean; bgStrength: number; front: Layer[]; back: Layer[]; previewDataUrl: string; notes: string; hasBack: boolean; backPreset: string;
}
export interface ColourOpt { value_id: number; label: string; hex: string; image_url: string; }

const CW = 640, CH = 480;
const FRONT: Record<string, { x: number; y: number; w: number }> = {
  'Left chest': { x: 0.584, y: 0.31, w: 0.13 }, 'Right chest': { x: 0.416, y: 0.31, w: 0.13 },
  'Centre chest': { x: 0.5, y: 0.42, w: 0.26 }, 'Full front': { x: 0.5, y: 0.5, w: 0.45 }
};
const BACK: Record<string, { x: number; y: number; w: number }> = { 'Big logo': { x: 0.5, y: 0.42, w: 0.42 }, 'Small logo': { x: 0.5, y: 0.22, w: 0.14 } };

/**
 * Full-screen logo designer (works for guests, nothing is uploaded until the customer adds to cart).
 * Steps: upload logo -> crop -> design on front/back of the product.
 */
@Component({
  selector: 'app-design-editor',
  imports: [FormsModule],
  template: `
  @if (step() !== 'edit') {
    <div class="scrim" (click)="closed.emit()"></div>
    <div class="modal" role="dialog" aria-modal="true">
      @if (step() === 'upload') {
        <div class="row between"><h3>Design your {{ productName() }}</h3><button class="x" (click)="closed.emit()" aria-label="Close">&times;</button></div>
        <p class="muted small">Upload your logo. We place it on the product for you. You can change colour, size and text next.</p>
        @if (!file) { <label class="drop"><input type="file" accept=".png,.jpg,.jpeg,.webp" (change)="pick($event)" hidden><span class="up">&#8679;</span><span><strong>Upload your logo</strong><br><span class="small muted">PNG, JPG or WEBP. For PDF / AI / PSD / CDR use "Just upload your logo".</span></span></label> }
        @else { <div class="ok"><img [src]="rawUrl" alt=""><div><strong>Logo added</strong><br><span class="small muted">{{ file.name }}</span></div><button class="btn ghost sm" (click)="file = null">Remove</button></div> }
        <input class="form-control" [(ngModel)]="companyName" placeholder="Company / Brand Name (optional)" maxlength="40" style="margin:.75rem 0">
        @if (error()) { <div class="alert error">{{ error() }}</div> }
        <button class="btn accent block" [disabled]="!file" (click)="toCrop()">&#10024; Create my design</button>
      }
      @if (step() === 'crop') {
        <div class="row between"><div><h3>Crop your logo</h3><div class="small ok-t">&#10024; We found your logo. Drag the corners to adjust.</div></div><button class="x" (click)="closed.emit()" aria-label="Close">&times;</button></div>
        <div class="cropbox" #cropbox><img [src]="rawUrl" alt="" (load)="initCrop()" draggable="false">
          <div class="crop" [style.left.%]="crop.x * 100" [style.top.%]="crop.y * 100" [style.width.%]="crop.w * 100" [style.height.%]="crop.h * 100">
            @for (c of corners; track c) { <span class="hd" [class]="c" (pointerdown)="cropDown($event, c)" (pointermove)="cropMove($event)" (pointerup)="cropUp()"></span> }
            <span class="mv" (pointerdown)="cropDown($event, 'move')" (pointermove)="cropMove($event)" (pointerup)="cropUp()"></span></div></div>
        <p class="cap">SUGGESTIONS</p>
        <div class="row"><button class="chip" [class.on]="sug === 'logo'" (click)="suggest('logo')">Logo <small>Recommended</small></button><button class="chip" [class.on]="sug === 'full'" (click)="suggest('full')">Full image</button></div>
        <div class="grid cols-2" style="margin-top:.9rem"><button class="btn ghost" (click)="applyCrop(true)">Use full image</button><button class="btn accent" (click)="applyCrop(false)">Crop &amp; use</button></div>
      }
      @if (step() === 'loading') { <div class="center load"><div class="spinner"></div><h3>Designing your {{ productName() }}...</h3><p class="muted small">Placing your logo on the product</p></div> }
    </div>
  } @else {
  <div class="ed">
    <header class="top"><button class="btn ghost sm" (click)="closed.emit()">&lsaquo; Back to product</button>
      <div class="ttl"><span class="cap2">CUSTOMIZE</span><strong>{{ productName() }}</strong></div><span class="grow"></span>
      <span class="chip2">{{ qty() }} pcs &middot; {{ unitPrice() }} each<br><strong>{{ total() }}</strong></span><button class="btn accent" (click)="finish()" [disabled]="busy()">&#10003; Done</button></header>
    <div class="body">
      <aside class="left">
        <div class="tabs2"><button [class.on]="tab() === 'product'" (click)="tab.set('product')">&#128085;<br>Product</button><button [class.on]="tab() === 'text'" (click)="tab.set('text')">T<br>Text &amp; add</button></div>
        <div class="pane">
        @if (tab() === 'product') {
          <div class="info"><strong>Logo on the {{ side() }} side</strong><br><span class="small muted">Want a different logo on the {{ side() === 'front' ? 'back' : 'front' }}? Tap {{ side() === 'front' ? 'Back' : 'Front' }} above.</span></div>
          @if (colours().length) { <h4>Colour</h4><div class="sw">@for (c of colours(); track c.value_id) { <button type="button" class="dot" [class.on]="colourId === c.value_id" [style.background]="c.hex" [title]="c.label" (click)="setColour(c)" [attr.aria-label]="c.label"></button> }</div> }
          <h4>Quick design</h4><p class="lab">Front position</p>
          <div class="opts3">@for (p of frontPresets; track p) { <button [class.on]="frontPreset === p" (click)="setFront(p)">{{ p }}</button> }</div>
          <p class="lab">Back print</p>
          <div class="opts3">@for (p of backPresets; track p) { <button [class.on]="backPreset === p" (click)="setBack(p)">{{ p }}</button> }</div>
          <p class="lab">Print colour</p>
          <div class="opts2">@for (p of printColours; track p.v) { <button [class.on]="printColour === p.v" (click)="setPrintColour(p.v)">{{ p.l }}</button> }</div>
          <label class="tg"><input type="checkbox" [checked]="hasName()" (change)="toggleName()"> Add company name below logo</label>
          <p class="lab">Logo size <span class="val">{{ logoPct() }}%</span></p><input type="range" min="30" max="250" [value]="logoPct()" (input)="setLogoPct($any($event.target).value)" (change)="commit()">
          <h4>Logo background</h4>
          <label class="tg"><input type="checkbox" [checked]="removeBg" (change)="removeBg = $any($event.target).checked; rebuild(); commit()"> Remove logo background</label>
          @if (removeBg) { <p class="lab">Background removal strength <span class="val">{{ bgStrength }}</span></p><input type="range" min="5" max="100" [value]="bgStrength" (input)="bgStrength = +$any($event.target).value; rebuild()" (change)="commit()"> }
        } @else {
          <h4>Text</h4>
          <button class="add big" (click)="addText('Your heading', 30, true)">Add a heading</button><button class="add" (click)="addText('Your text', 20, false)">Add text</button><button class="add sm" (click)="addText('Small text', 14, false)">Add small text</button>
          <button class="add" (click)="addText('+91 98765 43210', 16, false)"><strong>+91 98765 43210</strong><br><span class="small muted">Phone number</span></button>
          <button class="add" (click)="addText('www.yourbrand.com', 16, false)"><strong>www.yourbrand.com</strong><br><span class="small muted">Website</span></button>
          <h4>Add</h4><div class="opts3">
            <button (click)="addLogoLayer()">&#128444;<br>Logo</button><button (click)="addText(companyName || 'Company name', 22, true)">T<br>Company name</button><button (click)="addText('Curved text', 22, true, true)">&#8978;<br>Curved text</button>
            <label class="up2">&#8679;<br>Upload image<input type="file" accept=".png,.jpg,.jpeg,.webp" hidden (change)="addImage($event)"></label></div>
          <h4>Shapes</h4><div class="opts3 shapes">@for (s of shapes; track s) { <button (click)="addShape(s)" [attr.aria-label]="s">{{ shapeIcon(s) }}</button> }</div>
        }
        </div>
      </aside>
      <main class="mid">
        <div class="bar2"><button class="u" (click)="undo()" [disabled]="!hist.length" aria-label="Undo">&#8630;</button><button class="u" (click)="redo()" [disabled]="!redoStack.length" aria-label="Redo">&#8631;</button>
          <div class="seg"><button [class.on]="side() === 'front'" (click)="setSide('front')">Front@if (front.length) { <i></i> }</button><button [class.on]="side() === 'back'" (click)="setSide('back')">Back@if (back.length) { <i></i> }</button></div>
          <div class="zm"><button (click)="zoom.set(max(50, zoom() - 10))" aria-label="Zoom out">&minus;</button><span>{{ zoom() }}%</span><button (click)="zoom.set(min(200, zoom() + 10))" aria-label="Zoom in">+</button></div></div>
        <div class="stage"><canvas #cv [width]="W" [height]="H" [style.width.%]="zoom()" (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up()" (pointercancel)="up()"></canvas></div>
        <div class="pos"><span class="small muted">Logo position</span>@for (p of posList(); track p) { <button class="chip" (click)="place(p)">{{ p }}</button> }</div>
      </main>
      <aside class="right">
        @if (sel(); as l) {
          <h4>{{ l.type === 'text' || l.type === 'name' ? 'Text' : l.type === 'shape' ? 'Shape' : 'Logo' }}</h4>
          @if (l.type === 'text' || l.type === 'name') { <input class="form-control" [ngModel]="l.text" (ngModelChange)="l.text = $event; draw()" (change)="commit()" maxlength="60">
            <div class="row" style="margin:.5rem 0"><input type="color" class="clr" [ngModel]="l.color" (ngModelChange)="l.color = $event; draw()" (change)="commit()"><label class="tg" style="margin:0"><input type="checkbox" [ngModel]="l.curved" (ngModelChange)="l.curved = $event; draw(); commit()"> Curved</label></div>
            <p class="lab">Font size <span class="val">{{ l.font }}</span></p><input type="range" min="8" max="90" [ngModel]="l.font" (ngModelChange)="l.font = +$event; draw()" (change)="commit()"> }
          @else { @if (l.type === 'shape') { <input type="color" class="clr" [ngModel]="l.color" (ngModelChange)="l.color = $event; draw()" (change)="commit()"> }
            <p class="lab">Size <span class="val">{{ Math.round(l.w * 100) }}%</span></p><input type="range" min="3" max="95" [ngModel]="l.w * 100" (ngModelChange)="l.w = +$event / 100; draw()" (change)="commit()"> }
          <p class="lab">Rotate <span class="val">{{ l.rot }}&deg;</span></p><input type="range" min="-180" max="180" [ngModel]="l.rot" (ngModelChange)="l.rot = +$event; draw()" (change)="commit()">
          <button class="btn danger sm" style="margin-top:.75rem" (click)="remove()">Delete layer</button>
        } @else { <h4>Click any layer on the product to edit it.</h4><p class="small muted">Drag to move &middot; corner handle to resize &middot; use the sliders to rotate.</p> }
      </aside>
    </div>
  </div> }`,
  styles: [`.scrim{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:200}.modal{position:fixed;z-index:210;left:50%;top:50%;transform:translate(-50%,-50%);width:min(440px,94vw);max-height:92vh;overflow:auto;background:#fff;border-radius:18px;padding:1.25rem;box-shadow:0 20px 60px rgba(0,0,0,.3)}
  .x{background:none;border:0;font-size:1.8rem;cursor:pointer;line-height:1}.drop{display:flex;gap:1rem;align-items:center;border:2px dashed #cbd5e1;border-radius:14px;padding:1rem;cursor:pointer;margin:1rem 0 .25rem;background:#f8fafc}
  .up{width:46px;height:46px;border-radius:10px;background:#fff;border:1px solid var(--border);display:grid;place-items:center;font-size:1.3rem;flex:none}.ok{display:flex;gap:.75rem;align-items:center;border:1px solid #bbf7d0;background:#f0fdf4;border-radius:12px;padding:.6rem;margin:1rem 0 .25rem}.ok img{width:46px;height:46px;object-fit:contain;background:#fff;border-radius:8px}.ok .btn{margin-left:auto}.ok-t{color:#15803d}
  .cropbox{position:relative;margin:.75rem auto;max-width:100%;width:fit-content;background:repeating-conic-gradient(#e2e8f0 0 25%,#fff 0 50%) 0 0/16px 16px;touch-action:none;user-select:none}.cropbox img{display:block;max-width:100%;max-height:300px}
  .crop{position:absolute;border:2px solid var(--accent);box-shadow:0 0 0 999px rgba(15,23,42,.45)}.mv{position:absolute;inset:0;cursor:move}.hd{position:absolute;width:20px;height:20px;border-radius:50%;background:#fff;border:2px solid var(--accent);z-index:2;touch-action:none}
  .hd.nw{left:-11px;top:-11px;cursor:nwse-resize}.hd.ne{right:-11px;top:-11px;cursor:nesw-resize}.hd.sw{left:-11px;bottom:-11px;cursor:nesw-resize}.hd.se{right:-11px;bottom:-11px;cursor:nwse-resize}
  .cap{font-size:.72rem;letter-spacing:.06em;color:var(--muted);font-weight:700;margin:.5rem 0}.chip{border:1.5px solid var(--border);background:#fff;border-radius:10px;padding:.45rem .8rem;font:inherit;font-weight:600;cursor:pointer}.chip.on{border-color:var(--accent);background:#fff7ed}.chip small{display:block;color:var(--accent-dark);font-size:.68rem}.load{padding:1.5rem 0}
  .ed{position:fixed;inset:0;z-index:250;background:#f4f4f5;display:flex;flex-direction:column}.top{display:flex;align-items:center;gap:.75rem;background:#fff;border-bottom:1px solid var(--border);padding:.5rem .9rem}.ttl{display:flex;flex-direction:column;line-height:1.2}.cap2{font-size:.65rem;color:var(--accent-dark);font-weight:800;letter-spacing:.06em}.grow{flex:1}
  .chip2{border:1.5px solid #fdba74;border-radius:10px;padding:.2rem .6rem;font-size:.75rem;text-align:right;line-height:1.2;background:#fff7ed}.body{flex:1;display:grid;grid-template-columns:260px minmax(0,1fr) 250px;min-height:0}
  .left{background:#fff;border-right:1px solid var(--border);display:flex;min-height:0}.tabs2{display:flex;flex-direction:column;border-right:1px solid var(--border);width:62px;flex:none}.tabs2 button{background:none;border:0;padding:.7rem .2rem;font:inherit;font-size:.7rem;cursor:pointer;color:var(--muted)}.tabs2 button.on{color:var(--accent-dark);background:#fff7ed;font-weight:700}
  .pane{flex:1;overflow:auto;padding:.8rem;min-width:0}.pane h4,.right h4{margin:.9rem 0 .4rem;font-size:.85rem;text-transform:uppercase;letter-spacing:.04em}.info{background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:.6rem;font-size:.85rem}
  .sw{display:flex;flex-wrap:wrap;gap:.45rem}.dot{width:30px;height:30px;border-radius:50%;border:2px solid #e2e8f0;cursor:pointer}.dot.on{border-color:var(--accent);box-shadow:0 0 0 2px #fff,0 0 0 4px var(--accent)}
  .lab{font-size:.82rem;font-weight:600;margin:.7rem 0 .3rem;display:flex;justify-content:space-between}.val{background:#f1f5f9;border-radius:6px;padding:0 .4rem}.opts3,.opts2{display:grid;gap:.4rem}.opts3{grid-template-columns:repeat(3,1fr)}.opts2{grid-template-columns:repeat(2,1fr)}
  .opts3 button,.opts2 button,.up2{border:1.5px solid var(--border);background:#fff;border-radius:10px;padding:.5rem .2rem;font:inherit;font-size:.8rem;font-weight:600;cursor:pointer;text-align:center;line-height:1.2}.opts3 button.on,.opts2 button.on{border-color:var(--accent);background:#fff7ed;color:var(--accent-dark)}
  .tg{display:flex;gap:.5rem;align-items:center;font-weight:500;font-size:.85rem;margin:.7rem 0}.tg input{width:18px;height:18px}input[type=range]{width:100%;accent-color:var(--accent)}
  .add{display:block;width:100%;text-align:left;border:1.5px solid var(--border);background:#fff;border-radius:10px;padding:.7rem;margin-bottom:.45rem;font:inherit;cursor:pointer}.add.big{font-size:1.25rem;font-weight:800}.add.sm{font-size:.8rem}.shapes button{font-size:1.2rem}
  .mid{display:flex;flex-direction:column;min-width:0;min-height:0}.bar2{display:flex;align-items:center;justify-content:center;gap:.75rem;padding:.6rem;flex-wrap:wrap}.u,.zm button{width:34px;height:34px;border-radius:8px;border:1px solid var(--border);background:#fff;cursor:pointer;font-size:1.1rem}.u:disabled{opacity:.4}
  .seg{display:flex;background:#fff;border:1px solid var(--border);border-radius:10px;padding:3px}.seg button{border:0;background:none;padding:.35rem 1.1rem;border-radius:8px;font:inherit;font-weight:700;cursor:pointer;position:relative}.seg button.on{background:#0f172a;color:#fff}.seg i{position:absolute;top:4px;right:6px;width:6px;height:6px;border-radius:50%;background:var(--accent)}
  .zm{display:flex;align-items:center;gap:.4rem;font-size:.85rem}.stage{flex:1;overflow:auto;display:flex;justify-content:center;align-items:flex-start;padding:.5rem}.stage canvas{max-width:none;border-radius:14px;background:#e5e7eb;box-shadow:var(--shadow);touch-action:none;cursor:default;height:auto;max-height:none;width:70%}
  .pos{display:flex;gap:.5rem;align-items:center;justify-content:center;padding:.6rem;flex-wrap:wrap;background:#fff;border-top:1px solid var(--border)}.right{background:#fff;border-left:1px solid var(--border);padding:.9rem;overflow:auto}.clr{width:44px;height:36px;border:0;padding:0;background:none}
  @media (max-width: 980px){.body{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;overflow:auto}.left{order:3;max-height:42vh}.mid{order:1}.right{order:2;border-left:0;border-top:1px solid var(--border)}.ttl{display:none}.stage canvas{width:100%}}`]
})
export class DesignEditorComponent implements OnInit, OnDestroy, AfterViewChecked {
  productName = input('product'); colours = input<ColourOpt[]>([]); colourValueId = input<number | null>(null); baseImage = input('');
  unitPrice = input(''); total = input(''); qty = input(0); existing = input<DesignState | null>(null);
  done = output<DesignState>(); closed = output<void>();
  @ViewChild('cv') cvRef?: ElementRef<HTMLCanvasElement>; @ViewChild('cropbox') cropRef?: ElementRef<HTMLDivElement>;

  W = CW; H = CH; Math = Math; max = Math.max; min = Math.min;
  step = signal<'upload' | 'crop' | 'loading' | 'edit'>('upload'); tab = signal<'product' | 'text'>('product'); side = signal<'front' | 'back'>('front');
  zoom = signal(70); busy = signal(false); error = signal(''); selId = signal<number | null>(null); version = signal(0);
  file: File | null = null; rawUrl = ''; companyName = ''; logoUrl = '';
  crop = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 }; sug: 'logo' | 'full' = 'logo'; corners = ['nw', 'ne', 'sw', 'se']; private cropMode = ''; private cropStart = { x: 0, y: 0, c: { x: 0, y: 0, w: 0, h: 0 } };
  front: Layer[] = []; back: Layer[] = []; hist: string[] = []; redoStack: string[] = []; private nextId = 1;
  frontPresets = ['Left chest', 'Right chest', 'Centre chest']; backPresets = ['Big logo', 'Small logo', 'No back print']; frontPreset = 'Left chest'; backPreset = 'No back print';
  printColours: { v: 'full' | 'white' | 'black' | 'auto'; l: string }[] = [{ v: 'full', l: 'Full Colour' }, { v: 'white', l: 'White' }, { v: 'black', l: 'Black' }, { v: 'auto', l: 'Auto' }];
  printColour: 'full' | 'white' | 'black' | 'auto' = 'auto'; removeBg = true; bgStrength = 45; colourId: number | null = null; colourImage = '';
  shapes = ['rect', 'round', 'circle', 'ring', 'triangle', 'line'];
  private logoImg: HTMLImageElement | null = null; private logoCanvas: HTMLCanvasElement | null = null; private imgCache = new Map<string, HTMLImageElement>(); private extra = new Map<number, HTMLImageElement>();
  private dragging: { id: number; dx: number; dy: number; mode: 'move' | 'resize' } | null = null; private needDraw = false;

  ngOnInit() { this.init(); }
  private init() {
    this.colourId = this.colourValueId(); this.colourImage = this.colours().find(c => c.value_id === this.colourId)?.image_url ?? this.baseImage();
    const ex = this.existing();
    if (ex) {
      this.file = ex.original; this.logoUrl = ex.logoUrl; this.companyName = ex.companyName; this.printColour = ex.printColour; this.removeBg = ex.removeBg; this.bgStrength = ex.bgStrength;
      this.front = JSON.parse(JSON.stringify(ex.front)); this.back = JSON.parse(JSON.stringify(ex.back)); this.backPreset = ex.backPreset; this.nextId = 1000;
      this.loadLogo(ex.logoUrl, () => { this.hist = []; this.commit(); this.step.set('edit'); this.needDraw = true; });
    }
  }
  ngAfterViewChecked() { if (this.needDraw && this.cvRef) { this.needDraw = false; this.draw(); } }
  ngOnDestroy() { if (this.rawUrl) URL.revokeObjectURL(this.rawUrl); }

  // ---------- upload & crop ----------
  pick(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    if (!/\.(png|jpe?g|webp)$/i.test(f.name)) { this.error.set('Please choose a PNG, JPG or WEBP image.'); return; }
    this.error.set(''); this.file = f; if (this.rawUrl) URL.revokeObjectURL(this.rawUrl); this.rawUrl = URL.createObjectURL(f);
  }
  toCrop() { this.step.set('crop'); }
  initCrop() { this.suggest('logo'); }
  suggest(k: 'logo' | 'full') {
    this.sug = k;
    if (k === 'full') { this.crop = { x: 0, y: 0, w: 1, h: 1 }; return; }
    const i = new Image(); i.onload = () => { const b = this.trimBox(i); this.crop = b ?? { x: 0.05, y: 0.05, w: 0.9, h: 0.9 }; }; i.src = this.rawUrl;
  }
  private trimBox(i: HTMLImageElement) {
    const s = Math.min(1, 300 / Math.max(i.width, i.height)); const w = Math.max(1, Math.round(i.width * s)), h = Math.max(1, Math.round(i.height * s));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.drawImage(i, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data;
    const bg = [d[0], d[1], d[2], d[3]]; let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = (y * w + x) * 4; const diff = Math.abs(d[p] - bg[0]) + Math.abs(d[p + 1] - bg[1]) + Math.abs(d[p + 2] - bg[2]) + Math.abs(d[p + 3] - bg[3]);
      if (diff > 60) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }
    if (x1 <= x0 || y1 <= y0) return null; const px = 0.02; 
    return { x: Math.max(0, x0 / w - px), y: Math.max(0, y0 / h - px), w: Math.min(1, (x1 - x0) / w + 2 * px), h: Math.min(1, (y1 - y0) / h + 2 * px) };
  }
  cropDown(e: PointerEvent, mode: string) { e.stopPropagation(); (e.target as HTMLElement).setPointerCapture(e.pointerId); this.cropMode = mode; this.cropStart = { x: e.clientX, y: e.clientY, c: { ...this.crop } }; this.sug = 'logo'; }
  cropMove(e: PointerEvent) {
    if (!this.cropMode || !this.cropRef) return; const r = this.cropRef.nativeElement.getBoundingClientRect();
    const dx = (e.clientX - this.cropStart.x) / r.width, dy = (e.clientY - this.cropStart.y) / r.height, s = this.cropStart.c; let { x, y, w, h } = s; const m = 0.05;
    if (this.cropMode === 'move') { x = Math.min(1 - w, Math.max(0, s.x + dx)); y = Math.min(1 - h, Math.max(0, s.y + dy)); }
    else {
      if (this.cropMode.includes('w')) { x = Math.min(s.x + s.w - m, Math.max(0, s.x + dx)); w = s.x + s.w - x; } else { w = Math.min(1 - s.x, Math.max(m, s.w + dx)); }
      if (this.cropMode.includes('n')) { y = Math.min(s.y + s.h - m, Math.max(0, s.y + dy)); h = s.y + s.h - y; } else { h = Math.min(1 - s.y, Math.max(m, s.h + dy)); }
    }
    this.crop = { x, y, w, h };
  }
  cropUp() { this.cropMode = ''; }
  applyCrop(full: boolean) {
    const i = new Image(); i.onload = () => {
      const c = full ? { x: 0, y: 0, w: 1, h: 1 } : this.crop; const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(i.width * c.w)); cv.height = Math.max(1, Math.round(i.height * c.h));
      cv.getContext('2d')!.drawImage(i, i.width * c.x, i.height * c.y, i.width * c.w, i.height * c.h, 0, 0, cv.width, cv.height);
      this.logoUrl = cv.toDataURL('image/png'); this.step.set('loading');
      this.loadLogo(this.logoUrl, () => { this.buildInitial(); setTimeout(() => { this.step.set('edit'); this.needDraw = true; }, 900); });
    }; i.src = this.rawUrl;
  }
  private loadLogo(url: string, cb: () => void) { const i = new Image(); i.onload = () => { this.logoImg = i; this.rebuild(false); cb(); }; i.src = url; }
  private buildInitial() {
    this.front = [{ id: this.nextId++, type: 'logo', ...FRONT['Left chest'], base: FRONT['Left chest'].w, rot: 0, preset: 'Left chest' }];
    if (this.companyName.trim()) this.front.push({ id: this.nextId++, type: 'name', x: 0.584, y: 0.38, w: 0.1, rot: 0, text: this.companyName.trim(), font: 12, color: '#ffffff' });
    this.back = []; this.frontPreset = 'Left chest'; this.backPreset = 'No back print'; this.hist = []; this.commit();
  }

  // ---------- logo processing ----------
  rebuild(redraw = true) {
    if (!this.logoImg) return; const i = this.logoImg; const s = Math.min(1, 700 / Math.max(i.width, i.height)); const w = Math.max(1, Math.round(i.width * s)), h = Math.max(1, Math.round(i.height * s));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.drawImage(i, 0, 0, w, h);
    if (this.removeBg) {
      const im = g.getImageData(0, 0, w, h), d = im.data; const br = d[0], bgc = d[1], bb = d[2], ba = d[3]; const thr = this.bgStrength * 4.5;
      for (let p = 0; p < d.length; p += 4) { const diff = ba < 10 ? (d[p + 3] < 10 ? 0 : 999) : Math.abs(d[p] - br) + Math.abs(d[p + 1] - bgc) + Math.abs(d[p + 2] - bb); if (diff < thr) d[p + 3] = 0; else if (diff < thr * 1.4) d[p + 3] = Math.round(d[p + 3] * (diff - thr) / (thr * 0.4)); }
      g.putImageData(im, 0, 0);
    }
    const tint = this.printColour === 'white' ? '#ffffff' : this.printColour === 'black' ? '#000000' : null;
    if (tint) { g.globalCompositeOperation = 'source-in'; g.fillStyle = tint; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }
    this.logoCanvas = c; if (redraw) this.draw();
  }
  setPrintColour(v: 'full' | 'white' | 'black' | 'auto') { this.printColour = v; this.rebuild(); this.commit(); }

  // ---------- drawing ----------
  private base(side: 'front' | 'back'): HTMLImageElement | null {
    const url = this.plain(this.colourImage || this.baseImage(), side); const c = this.imgCache.get(url); if (c) return c.complete && c.naturalWidth ? c : null;
    const i = new Image(); this.imgCache.set(url, i); i.onload = () => this.draw(); i.onerror = () => { const o = this.colourImage || this.baseImage(); if (i.src.indexOf(o) < 0) i.src = o; }; i.src = url; return null;
  }
  private plain(url: string, side: string) { const m = url.match(/^(.*\/)([a-z]+)-([a-z0-9-]+)\.svg$/); return m ? `${m[1]}${m[2]}-${side}-${m[3]}.svg` : url; }
  private layers(side: 'front' | 'back') { return side === 'front' ? this.front : this.back; }
  private dims(g: CanvasRenderingContext2D, l: Layer, k: number): { w: number; h: number } {
    if (l.type === 'text' || l.type === 'name') { g.font = `${l.type === 'name' || l.font! > 24 ? '700' : '600'} ${l.font! * k}px Segoe UI, Arial, sans-serif`; const w = Math.max(10, g.measureText(l.text ?? '').width); return { w, h: l.font! * k * 1.25 }; }
    const w = l.w * CW * k; if (l.type === 'shape') return { w, h: l.shape === 'line' ? Math.max(3, w * 0.04) : w };
    const src = l.type === 'logo' ? this.logoCanvas : this.extra.get(l.id); const r = src ? (src as HTMLCanvasElement).height / (src as HTMLCanvasElement).width : 1; return { w, h: w * r };
  }
  private drawLayer(g: CanvasRenderingContext2D, l: Layer, k: number) {
    g.save(); g.translate(l.x * CW * k, l.y * CH * k); g.rotate(l.rot * Math.PI / 180); const d = this.dims(g, l, k);
    if (l.type === 'logo' && this.logoCanvas) g.drawImage(this.logoCanvas, -d.w / 2, -d.h / 2, d.w, d.h);
    else if (l.type === 'image') { const i = this.extra.get(l.id); if (i) g.drawImage(i, -d.w / 2, -d.h / 2, d.w, d.h); }
    else if (l.type === 'text' || l.type === 'name') {
      g.fillStyle = l.color || '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (l.curved) { const txt = l.text ?? ''; const r = d.w * 0.7; const span = d.w / r; let a = -span / 2; for (const ch of txt) { const cw = g.measureText(ch).width; g.save(); g.rotate(a + cw / r / 2); g.translate(0, -r); g.fillText(ch, 0, 0); g.restore(); a += cw / r; } }
      else g.fillText(l.text ?? '', 0, 0);
    } else if (l.type === 'shape') {
      g.fillStyle = l.color || '#ffffff'; g.strokeStyle = l.color || '#ffffff'; const w = d.w, h = d.h;
      if (l.shape === 'rect') g.fillRect(-w / 2, -h / 2, w, h * 0.7);
      else if (l.shape === 'round') { g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h * 0.7, w * 0.15); g.fill(); }
      else if (l.shape === 'circle') { g.beginPath(); g.arc(0, 0, w / 2, 0, 7); g.fill(); }
      else if (l.shape === 'ring') { g.lineWidth = w * 0.1; g.beginPath(); g.arc(0, 0, w * 0.45, 0, 7); g.stroke(); }
      else if (l.shape === 'triangle') { g.beginPath(); g.moveTo(0, -h / 2); g.lineTo(w / 2, h / 2); g.lineTo(-w / 2, h / 2); g.closePath(); g.fill(); }
      else g.fillRect(-w / 2, -h / 2, w, h);
    }
    g.restore();
  }
  draw() {
    const c = this.cvRef?.nativeElement; if (!c) return; const g = c.getContext('2d')!; g.clearRect(0, 0, CW, CH); this.paintSide(g, 1, this.side(), true); this.version.update(v => v + 1);
  }
  private paintSide(g: CanvasRenderingContext2D, k: number, side: 'front' | 'back', ui: boolean, baseImg?: HTMLImageElement | null) {
    const b = baseImg ?? this.base(side); g.fillStyle = '#e5e7eb'; g.fillRect(0, 0, CW * k, CH * k); if (b) g.drawImage(b, 0, 0, CW * k, CH * k);
    for (const l of this.layers(side)) this.drawLayer(g, l, k);
    if (ui) { const s = this.sel(); if (s) { g.save(); g.translate(s.x * CW, s.y * CH); g.rotate(s.rot * Math.PI / 180); const d = this.dims(g, s, 1); g.setLineDash([6, 4]); g.strokeStyle = '#f97316'; g.lineWidth = 1.5; g.strokeRect(-d.w / 2 - 4, -d.h / 2 - 4, d.w + 8, d.h + 8); g.setLineDash([]); g.fillStyle = '#fff'; g.beginPath(); g.arc(d.w / 2 + 4, d.h / 2 + 4, 7, 0, 7); g.fill(); g.stroke(); g.restore(); } }
  }
  sel(): Layer | null { const id = this.selId(); this.version(); return id == null ? null : [...this.front, ...this.back].find(l => l.id === id) ?? null; }

  // ---------- pointer ----------
  private pt(e: PointerEvent) { const r = this.cvRef!.nativeElement.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * CW, y: (e.clientY - r.top) / r.height * CH }; }
  down(e: PointerEvent) {
    const p = this.pt(e); const g = this.cvRef!.nativeElement.getContext('2d')!; const s = this.sel();
    if (s && this.layers(this.side()).includes(s)) { const loc = this.local(g, s, p); const d = this.dims(g, s, 1); if (Math.hypot(loc.x - (d.w / 2 + 4), loc.y - (d.h / 2 + 4)) < 14) { this.dragging = { id: s.id, dx: 0, dy: 0, mode: 'resize' }; this.cvRef!.nativeElement.setPointerCapture(e.pointerId); return; } }
    const ls = this.layers(this.side()); for (let i = ls.length - 1; i >= 0; i--) { const l = ls[i]; const loc = this.local(g, l, p); const d = this.dims(g, l, 1);
      if (Math.abs(loc.x) <= d.w / 2 + 6 && Math.abs(loc.y) <= d.h / 2 + 6) { this.selId.set(l.id); this.dragging = { id: l.id, dx: p.x - l.x * CW, dy: p.y - l.y * CH, mode: 'move' }; this.cvRef!.nativeElement.setPointerCapture(e.pointerId); this.draw(); return; } }
    this.selId.set(null); this.draw();
  }
  private local(g: CanvasRenderingContext2D, l: Layer, p: { x: number; y: number }) { const a = -l.rot * Math.PI / 180, dx = p.x - l.x * CW, dy = p.y - l.y * CH; return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) }; }
  move(e: PointerEvent) {
    if (!this.dragging) return; const l = this.layers(this.side()).find(x => x.id === this.dragging!.id); if (!l) return; const p = this.pt(e); const g = this.cvRef!.nativeElement.getContext('2d')!;
    if (this.dragging.mode === 'move') { l.x = Math.min(1, Math.max(0, (p.x - this.dragging.dx) / CW)); l.y = Math.min(1, Math.max(0, (p.y - this.dragging.dy) / CH)); l.preset = undefined; }
    else { const loc = this.local(g, l, p); const half = Math.max(8, Math.abs(loc.x) - 4); if (l.type === 'text' || l.type === 'name') { const d = this.dims(g, l, 1); l.font = Math.min(90, Math.max(8, Math.round(l.font! * (half * 2) / d.w))); } else l.w = Math.min(0.95, Math.max(0.03, half * 2 / CW)); }
    this.draw();
  }
  up() { if (this.dragging) { this.dragging = null; this.commit(); this.draw(); } }

  // ---------- actions ----------
  setSide(s: 'front' | 'back') { this.side.set(s); this.selId.set(null); this.draw(); }
  setColour(c: ColourOpt) { this.colourId = c.value_id; this.colourImage = c.image_url; this.draw(); }
  private logoLayer(side: 'front' | 'back') { return this.layers(side).find(l => l.type === 'logo'); }
  setFront(p: string) { this.frontPreset = p; const l = this.logoLayer('front'); const v = FRONT[p]; if (l) { Object.assign(l, v, { base: v.w, preset: p }); } else this.front.unshift({ id: this.nextId++, type: 'logo', ...v, base: v.w, rot: 0, preset: p }); this.side.set('front'); this.commit(); this.draw(); }
  setBack(p: string) {
    this.backPreset = p; if (p === 'No back print') { this.back = this.back.filter(l => l.type !== 'logo'); } else { const v = BACK[p]; const l = this.logoLayer('back'); if (l) Object.assign(l, v, { base: v.w, preset: p }); else this.back.unshift({ id: this.nextId++, type: 'logo', ...v, base: v.w, rot: 0, preset: p }); this.side.set('back'); }
    this.commit(); this.draw();
  }
  posList() { return this.side() === 'front' ? ['Left chest', 'Right chest', 'Centre chest', 'Full front'] : ['Big logo', 'Small logo']; }
  place(p: string) { const t = this.side() === 'front' ? FRONT[p] : BACK[p]; let l = this.sel() && this.sel()!.type !== 'text' && this.sel()!.type !== 'name' ? this.sel()! : this.logoLayer(this.side()); if (!l) { l = { id: this.nextId++, type: 'logo', ...t, base: t.w, rot: 0 }; this.layers(this.side()).push(l); } Object.assign(l, t, { base: t.w, preset: p }); if (this.side() === 'front') this.frontPreset = p; else this.backPreset = p; this.commit(); this.draw(); }
  logoPct() { this.version(); const l = this.logoLayer(this.side()); return l ? Math.round(l.w / (l.base || l.w) * 100) : 100; }
  setLogoPct(v: string) { const l = this.logoLayer(this.side()); if (!l) return; l.w = (l.base || l.w) * (+v) / 100; this.draw(); }
  hasName() { return this.front.some(l => l.type === 'name'); }
  toggleName() {
    if (this.hasName()) this.front = this.front.filter(l => l.type !== 'name'); else { const lg = this.logoLayer('front'); this.front.push({ id: this.nextId++, type: 'name', x: lg?.x ?? 0.5, y: (lg?.y ?? 0.4) + 0.08, w: 0.1, rot: 0, text: this.companyName.trim() || 'Company name', font: 12, color: '#ffffff' }); }
    this.commit(); this.draw();
  }
  addText(t: string, size: number, bold: boolean, curved = false) { const l: Layer = { id: this.nextId++, type: 'text', x: 0.5, y: 0.55, w: 0.2, rot: 0, text: t, font: size, color: this.garmentDark() ? '#ffffff' : '#111827', curved }; this.layers(this.side()).push(l); this.selId.set(l.id); this.commit(); this.draw(); }
  addLogoLayer() { if (!this.logoLayer(this.side())) { const t = this.side() === 'front' ? FRONT['Centre chest'] : BACK['Big logo']; this.layers(this.side()).push({ id: this.nextId++, type: 'logo', ...t, base: t.w, rot: 0 }); this.commit(); this.draw(); } }
  addImage(e: Event) { const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const i = new Image(); i.onload = () => { const l: Layer = { id: this.nextId++, type: 'image', x: 0.5, y: 0.5, w: 0.2, rot: 0, src: r.result as string }; this.extra.set(l.id, i); this.layers(this.side()).push(l); this.selId.set(l.id); this.commit(); this.draw(); }; i.src = r.result as string; }; r.readAsDataURL(f); }
  addShape(s: string) { const l: Layer = { id: this.nextId++, type: 'shape', shape: s, x: 0.5, y: 0.6, w: 0.12, rot: 0, color: this.garmentDark() ? '#ffffff' : '#111827' }; this.layers(this.side()).push(l); this.selId.set(l.id); this.commit(); this.draw(); }
  shapeIcon(s: string) { return ({ rect: '\u25AC', round: '\u25AD', circle: '\u25CF', ring: '\u25CB', triangle: '\u25B2', line: '\u2014' } as Record<string, string>)[s]; }
  private garmentDark() { const h = this.colours().find(c => c.value_id === this.colourId)?.hex ?? '#111827'; const n = parseInt(h.slice(1), 16); return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) < 150; }
  remove() { const id = this.selId(); this.front = this.front.filter(l => l.id !== id); this.back = this.back.filter(l => l.id !== id); this.selId.set(null); if (!this.logoLayer('back')) this.backPreset = 'No back print'; this.commit(); this.draw(); }

  // ---------- undo / redo ----------
  private snap() { return JSON.stringify({ f: this.front, b: this.back }); }
  commit() { const s = this.snap(); if (this.hist[this.hist.length - 1] !== s) { this.hist.push(s); if (this.hist.length > 40) this.hist.shift(); this.redoStack = []; } this.version.update(v => v + 1); }
  undo() { if (this.hist.length < 2) { return; } this.redoStack.push(this.hist.pop()!); this.restore(this.hist[this.hist.length - 1]); }
  redo() { const s = this.redoStack.pop(); if (!s) return; this.hist.push(s); this.restore(s); }
  private restore(s: string) { const o = JSON.parse(s); this.front = o.f; this.back = o.b; this.selId.set(null); this.draw(); }

  // ---------- finish ----------
  async finish() {
    this.busy.set(true);
    const load = (side: 'front' | 'back') => new Promise<HTMLImageElement | null>(res => { const o = this.colourImage || this.baseImage(); const i = new Image(); i.onload = () => res(i); i.onerror = () => { const j = new Image(); j.onload = () => res(j); j.onerror = () => res(null); j.src = o; }; i.src = this.plain(o, side); });
    const [fi, bi] = await Promise.all([load('front'), load('back')]);
    const c = document.createElement('canvas'); c.width = CW * 2; c.height = CH; const g = c.getContext('2d')!;
    g.save(); this.paintSide(g, 1, 'front', false, fi); g.restore(); g.save(); g.translate(CW, 0); g.beginPath(); g.rect(0, 0, CW, CH); g.clip(); this.paintSide(g, 1, 'back', false, bi); g.restore();
    const hasBack = this.back.length > 0; const desc = (ls: Layer[]) => ls.map(l => l.type === 'logo' ? `logo (${l.preset || 'custom'}, ${Math.round(l.w / (l.base || l.w) * 100)}%)` : l.type === 'text' || l.type === 'name' ? `text "${l.text}"` : l.type === 'image' ? 'extra image' : `shape ${l.shape}`).join(', ');
    const notes = `Design - Front: ${desc(this.front) || 'none'}. Back: ${desc(this.back) || 'no print'}. Print colour: ${this.printColour}${this.removeBg ? ', background removed' : ''}.`;
    this.busy.set(false);
    this.done.emit({ original: this.file!, logoUrl: this.logoUrl, companyName: this.companyName, colourValueId: this.colourId, colourImage: this.colourImage, printColour: this.printColour, removeBg: this.removeBg, bgStrength: this.bgStrength,
      front: this.front, back: this.back, previewDataUrl: c.toDataURL('image/png'), notes, hasBack, backPreset: this.backPreset });
  }
}
