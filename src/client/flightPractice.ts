import {glbName,isGlbProp} from './render/glbCatalog';
import {disposeHazeScreen} from './render/haze';
import {exhaustFor} from './render/exhaustProfiles';
import {CabinSwitch} from './cabinSwitch';
import {heritage,heritageJet,heritageChapters} from './heritageCatalog';
import {heavyAir,museumHeavy} from './heavyCatalog';
import {PracticeSound} from './practiceSound';
import {audio} from './audio';
import {PracticeSwap} from './practiceSwap';
import {capturePracticeView,carryPracticeView,type PracticeViewCarry} from './practiceViewCarry';
import {FrameMeter} from './frameMeter';
import {weatherAt} from './render/weather';
// Puts the stock game airframe and terrain in a renderer-only training room.
// The app's battle manager, simulation room and sockets are not constructed here.
import * as THREE from 'three';
import { buildPracticeWorld, practiceFields, type PracticeRegion } from './practiceFields';
import { envForTime } from '../shared/daytime';
import { gearHeight, machAt } from '../shared/physics';
import {CondensationFX} from './render/condensation';
import {poseTrainerNozzleArt} from './render/trainerNozzleArt';
import {PracticeTailPaint} from './render/practiceTailPaint';
import {PracticeTelemetry, practiceTelemetryLabel} from './practiceTelemetry';
import { type VehicleDef } from '../shared/vehicles';
import type { World } from '../shared/world';
import { getLang, t, td } from './i18n';
import type { Input } from './input';
import { settings } from './settings';
import { FlightPracticeState } from './flightPracticeState';
import { PracticeRollout, rolloutSpeed } from './practiceRollout';
import { glbJets } from './render/glbJets';
import { animateAir } from './render/airanim';
import { Environment3D } from './render/env';
import { createModel, disposeModel, type VModel } from './render/models';
import { DisplayFormation } from './displayFormation';
import { ownSkin } from './privateSkin';
import { SkySystem } from './render/sky';
import { Terrain } from './render/terrain';
import { Water } from './render/water';
import {cockpitEye,practicePanelFov,practiceInspectShot,trimAirCamera,showPilotHead,ChaseClearance} from './airViewArt';
import {practiceAircraft, deckReady} from './flightRoster';
import {carrierFor,carriersByMap,carrierBlocksCamera,insideDeck} from './carrierPractice';
import {drawXb70OnRunway} from './render/xb70Runway';
import {carrierArt,disposeCarrier,showHook} from './render/practiceCarrierArt';
import {SnowTracks} from './render/snowTracks';
import {TrainerChute} from './render/trainerChute';
import {InspectionCart} from './render/inspectionCart';
import {FlightPanel,panelStyle,PANEL_ID} from './render/flightPanel';
import {FlightTrail} from './render/flightTrail';
import {saveSettings} from './settings';
import {MANEUVER_LABEL} from '../shared/flight/maneuvers';

import {courseFace,type SoloCourseFace} from './render/soloCourseCard';

/** Flight-model options for a new practice clock, from the player's settings. */
const practiceModel=()=>({physics:settings.flightModel!=='classic',load:settings.practiceLoad??'clean',fuel:!!settings.practiceFuel});

export class FlightPractice {
  private trailArt=new FlightTrail();
  private modelButton?:HTMLButtonElement;
  private trailButton?:HTMLButtonElement;
  private fuelButton?:HTMLButtonElement;
  /** display-team wingmen, when the player flies a team livery (cosmetic, practice only) */
  private formation: DisplayFormation | null = null;
  private course?:SoloCourseFace;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(settings.fov, innerWidth / innerHeight, .8, 90000);
  private frustum = new THREE.Frustum();
  private matrix = new THREE.Matrix4();
  private focus = new THREE.Vector3();
  private direction = new THREE.Vector3();
  private inspectAim = new THREE.Vector3();
  private feedbackRotation=new THREE.Quaternion();
  private readonly rollAxis=new THREE.Vector3(0,0,1);
  private sky?: SkySystem;
  private terrain?: Terrain;
  private env?: Environment3D;
  private water?: Water;
  private plane?: VModel;
  private clock: FlightPracticeState;
  private lastState?: FlightPracticeState['state'];
  private root = document.createElement('section');
  private status = document.createElement('b');
  private readout = document.createElement('span');
  private weather = document.createElement('span');
  private perf=document.createElement('span');
  private swapStatus=document.createElement('span');
  private picker=new PracticeSwap<VModel>();
  private sound=new PracticeSound(audio);
  private stageForDraw(next:VModel){
    // compileAsync without parallel shader support may block the main thread.
    // In that case skip precompile; the replacement still swaps atomically.
    if(!this.renderer.extensions.has('KHR_parallel_shader_compile'))return Promise.resolve();
    next.root.position.copy(this.focus);
    return this.renderer.compileAsync(next.root,this.cam,this.scene);
  }
  private timings=new FrameMeter();
  private flameDemo=false;
  private tailPaint=new PracticeTailPaint();
  private flameSwitch?:HTMLButtonElement;
  private canDemo(){return !!this.plane?.flames.length && exhaustFor(this.clock.plane.id).boost;}
  private flowButton?: HTMLButtonElement;
  private inspectButton?: HTMLButtonElement;
  private trickButton?: HTMLButtonElement;
  private gustButton?: HTMLButtonElement;
  private arcadeHint?: HTMLElement;
  private arcadeControls?: HTMLElement;
  private arcadeStart?: HTMLButtonElement;
  private hookButton?: HTMLButtonElement;
  private serviceButton?: HTMLButtonElement;
  private rollout!: PracticeRollout;
  private longRollButton?: HTMLButtonElement;
  private takeoffBoostButton?: HTMLButtonElement;
  private longRollHint?: HTMLElement;
  private serviceCart?: InspectionCart;
  private trainerChute?: TrainerChute;
  private chuteHint=document.createElement('span');
  private ships:THREE.Group[]=[];
  private hookT=0;
  private setupButton?:HTMLButtonElement;
  private setupPanel?:HTMLElement;
  private setupOpen=false;

  private setSetupOpen(on:boolean){
    if(on===this.setupOpen)return;
    // Closing the compact menu hides the focused field/aircraft controls.
    // Return focus to the toggle; landscape keeps the header visible.
    const returnFocus=!on&&this.compactSetup()&&
      !!this.setupPanel?.contains(document.activeElement);
    this.setupOpen=on;
    this.root.classList.toggle('fp-open',on);
    const setup=this.setupButton!;
    setup.setAttribute('aria-expanded',String(on));
    setup.textContent=t(on?'fp.resume':'fp.setup');
    setup.setAttribute('aria-label',on?t('fp.resume'):[t('fp.region'),t('fp.aircraft'),t('fp.fields')].join(' · '));
    // Neither the button used to open the menu nor an old touch/key hold
    // should carry into the next simulation step.
    this.input.releaseAll();
    this.input.setEnabled(!on);
    if(returnFocus)setup.focus({preventScroll:true});
    if(on)this.sound.stop();
  }
  /** portrait phones and phones held sideways fold the set-up panel behind a button (style.css has the same limits) */
  private compactSetup(){return this.input.touchActive&&(innerWidth<=540&&innerWidth<=innerHeight||innerWidth>innerHeight&&innerHeight<=560);}
  private clearance=new ChaseClearance();
  private viewMode=-1;
  private canopySwitch?:CabinSwitch;
  private phoneSeat=false;
  private tracks?:SnowTracks;
  private off = false;
  private skipResumedFrame = false;
  private readonly suspendPractice = () => {
    this.skipResumedFrame = true;
    this.timings.reset();
    if(document.hidden)this.sound.stop();
  };
  private panel = new FlightPanel();
  private cloudCue=new CondensationFX(true);
  private telemetry=new PracticeTelemetry();

  constructor(private renderer: THREE.WebGLRenderer, private input: Input, canvas: HTMLCanvasElement, onExit: () => void, region:PracticeRegion='isles', onRegion?:(region:PracticeRegion,vid:string,view:PracticeViewCarry)=>void, initialVid?:string, initialView?:PracticeViewCarry, onSelected?:(region:PracticeRegion,vid:string)=>void) {
    this.cam.layers.enable(2); // View-only rain; water reflections still exclude it.
    const world = buildPracticeWorld(true,region);
    const vid=initialVid??(region==='pacific'?'j35':settings.lineup.jet?.vid);
    const def=practiceAircraft.find(a=>a.id===vid)??practiceAircraft.find(a=>a.id==='f22')!;
    this.clock = new FlightPracticeState(world, def, input, practiceModel());
    if(region==='pacific'&&deckReady(def.id))this.clock.selectField(world.airfields.findIndex(f=>!!carrierFor(f)));
    try {
      this.build(world, def);
      this.root.id = 'flight-practice';
      this.root.setAttribute('aria-label', t('fp.title'));
      const head = document.createElement('header'), title = document.createElement('strong');
      title.textContent = t('fp.title');
      head.id='fp-setup-panel';
      this.setupPanel=head;
      const hint = document.createElement('small');
      hint.textContent = t('fp.hint');
      const name = document.createElement('select');
      name.setAttribute('aria-label',t('fp.aircraft'));
      const rosterGroups=['fighters','carrier','support','museum',...heritageChapters] as const;
      const groups=Object.fromEntries(rosterGroups.map(k=>{
        const e=document.createElement('optgroup');e.label=t('fp.filter.'+k);return [k,e];
      }));
      for(const d of practiceAircraft){
        const opt=document.createElement('option');opt.value=d.id;
        const loc=getLang();
        opt.textContent=glbName(d.id,loc)??(heritageJet(d.id)?heritage[d.id][loc==='zh-CN'?'zh':loc==='ja'?'ja':'en']:museumHeavy(d.id)?heavyAir[d.id][loc==='zh-CN'?'zh':loc==='ja'?'ja':'en']:d.id==='j35'?t('fp.j35'):d.id==='j20'?t('fp.j20'):td(d.name));
        const chapter=heritageJet(d.id)?heritage[d.id].chapter:museumHeavy(d.id)||isGlbProp(d.id)||d.id==='b52h'||d.id==='xb70'?'museum':['swan','horizon','heron','manta','kestrel'].includes(d.id)?'support':deckReady(d.id)?'carrier':'fighters';
        groups[chapter].append(opt);
      }
      name.append(...rosterGroups.map(k=>groups[k]));
      name.value=def.id;
      name.onchange=()=>{
        const d=practiceAircraft.find(p=>p.id===name.value);
        if(this.setupOpen)this.setSetupOpen(false);
        else name.blur();
        if(!d||d.id===this.clock.plane.id){
          this.picker.cancel();this.swapStatus.textContent='';return;
        }
        this.swapStatus.textContent=t('fp.switching',{name:td(d.name)});
        void this.picker.select(
          () => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))),
          () => createModel(d.id,ownSkin(d.id,settings.skins[d.id]),true,false),
          next=>this.stageForDraw(next),
          next=>{
            const old=this.clock,index=world.airfields.indexOf(old.field);
            const selected=old.selected;
            const prior=this.plane;
            this.panel.hide();
            this.sound.stop();
            this.scene.add(next.root);
            this.plane=next;
            this.clock=new FlightPracticeState(world,d,input,practiceModel());
            this.clock.selectField(index);this.clock.reset(selected);
            // Changing the airframe restarts the checkpoint, not the player's view.
            // Read the view at commit time: it can change during shader preparation.
            carryPracticeView(this.clock,capturePracticeView(old),!!next.cockpit);
            this.lastState=undefined;this.hookT=0;this.flameDemo=false;this.timings.reset();
            this.swapStatus.textContent='';
            this.cloudCue.dispose();
            this.trainerChute?.dispose();this.trainerChute=undefined;
            if(prior){this.scene.remove(prior.root);disposeModel(prior);}
            this.formation?.dispose();
            this.formation = settings.formation !== false ? DisplayFormation.create(d, settings.skins[d.id], this.scene) : null;
            sync();
            onSelected?.(region,d.id);
          },
          next=>disposeModel(next),
          error=>{
            console.warn('Practice aircraft could not be prepared',error);

            name.value=this.clock.plane.id;
            this.swapStatus.textContent=t('fp.switchFailed');
          }
        );
      };
      const panel = document.createElement('div');
      this.status.setAttribute('role', 'status');
      panel.className = 'fp-panel';
      this.perf.title=t('fp.performanceHelp');
      this.swapStatus.setAttribute('role','status');
      panel.append(this.status, this.readout, this.weather,this.perf,this.swapStatus,this.chuteHint);
      const controls = document.createElement('div');
      controls.className = 'fp-actions';
      const cmd = (text:string, action: () => void) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.onclick = action;
        return b;
      };
      this.inspectButton=cmd(t('fp.inspect'),()=>this.clock.toggleInspection());
      this.inspectButton.className='fp-service fp-inspect';
      this.inspectButton.title=t('fp.inspectHelp');
      this.inspectButton.setAttribute('aria-pressed','false');
      panel.append(this.inspectButton);
      this.canopySwitch=new CabinSwitch(panel,true);
      this.serviceButton=cmd(t('fp.serviceCall'),()=>this.clock.startService());
      this.serviceButton.className='fp-service';
      this.serviceButton.hidden=true;
      panel.append(this.serviceButton);
      this.rollout = new PracticeRollout(panel, () => this.clock);
      this.longRollButton=cmd(t('fp.longRoll'),()=>this.clock.startLongRoll());
      this.longRollButton.className='fp-service fp-long-roll';
      this.longRollButton.hidden=true;
      this.longRollHint=document.createElement('small');
      this.longRollHint.className='fp-long-roll-note';
      this.longRollHint.setAttribute('role','status');
      this.longRollHint.hidden=true;
      this.takeoffBoostButton=cmd(t('fp.takeoffNormal'),()=>this.clock.toggleTakeoffBoost());
      this.takeoffBoostButton.className='fp-service fp-power-profile';
      this.takeoffBoostButton.hidden=true;
      panel.append(this.longRollButton,this.takeoffBoostButton,this.longRollHint);
      const fields = document.createElement('div');
      fields.className = 'fp-fields';
      fields.setAttribute('role', 'group');
      fields.setAttribute('aria-label', t('fp.fields'));
      const choices = world.airfields.map((strip,index) => {
        const deck=carrierFor(strip);
        const label=deck?t(deck.label):t(region==='isles'?practiceFields[index].label:region==='mist'?'fp.mistField':region==='snow'?'fp.snowField':index===0?'fp.westField':'fp.eastField');
        return cmd(label + (deck?'':' · ' + strip.length + ' m'), () => {
          this.clock.selectField(index);sync();this.setSetupOpen(false);
        });
      });
      const runway=cmd(t('fp.runway'),()=>this.clock.reset('runway'));
      const approach=cmd(t('fp.approach'),()=>this.clock.reset('approach'));
      const staticStrips=world.airfields.filter(f=>!carrierFor(f));
      const reduceMotion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):undefined;
      const sync=()=>{
        this.course=courseFace(this.clock.plane.id,staticStrips,this.clock.field,()=>!!reduceMotion?.matches);
        runway.textContent=t(this.clock.carrier?'fp.deckStart':'fp.runway');
        approach.textContent=t(this.clock.carrier?'fp.deckApproach':'fp.approach');
        hint.textContent=t(this.clock.carrier?'fp.deckHint':'fp.hint');
        choices.forEach((b,i)=>{
        b.setAttribute('aria-pressed',String(this.clock.field===world.airfields[i]));
        b.disabled=!!carrierFor(world.airfields[i])&&!deckReady(this.clock.plane.id);
        b.title=b.disabled?t('fp.deckRestricted'):'';
        });
      };
      sync();
      fields.append(...choices);
      const regions=document.createElement('select');
      regions.setAttribute('aria-label',t('fp.region'));
      const options:PracticeRegion[]=['isles','pacific','mist','snow'];
      for(const id of options){
        const o=document.createElement('option');o.value=id;o.textContent=t('fp.region.'+id);regions.append(o);
      }
      regions.value=region;
      regions.onchange=()=>{const id=options.find(o=>o===regions.value);if(id&&id!==region)onRegion?.(id,this.clock.plane.id,capturePracticeView(this.clock));};
      this.flameSwitch=cmd(t('fp.plume'),()=>{if(this.canDemo())this.flameDemo=!this.flameDemo;});
      this.flameSwitch.className='fp-plume-switch';
      // flight model: post-stall physics or the classic arcade model; the switch restarts the checkpoint
      this.modelButton=cmd('',()=>{
        settings.flightModel=settings.flightModel==='classic'?'physics':'classic';saveSettings();
        const old=this.clock,index=world.airfields.indexOf(old.field),selected=old.selected;
        this.clock=new FlightPracticeState(world,old.plane,input,practiceModel());
        this.clock.selectField(index);this.clock.reset(selected);
        carryPracticeView(this.clock,capturePracticeView(old),!!this.plane?.cockpit);
        this.lastState=undefined;
      });
      this.modelButton.className='fp-model-switch';
      this.trailButton=cmd(t('fp.trail'),()=>{settings.flightTrail=!settings.flightTrail;saveSettings();});
      this.trailButton.className='fp-trail-switch';
      // realistic fuel (off by default): like the model switch it restarts the checkpoint with full tanks for the load
      this.fuelButton=cmd(t('fp.fuel'),()=>{
        settings.practiceFuel=!settings.practiceFuel;saveSettings();
        const old=this.clock,index=world.airfields.indexOf(old.field),selected=old.selected;
        this.clock=new FlightPracticeState(world,old.plane,input,practiceModel());
        this.clock.selectField(index);this.clock.reset(selected);
        carryPracticeView(this.clock,capturePracticeView(old),!!this.plane?.cockpit);
        this.lastState=undefined;
      });
      this.fuelButton.className='fp-fuel-switch';this.fuelButton.title=t('fp.fuelHelp');
      head.append(title, regions, name, fields,this.flameSwitch,this.modelButton,this.trailButton,this.fuelButton,hint);
      this.flowButton=cmd(t('fp.flow'),()=>this.clock.toggleFlow());
      this.flowButton.className='fp-flow-toggle';
      this.trickButton=cmd('',()=>this.clock.nextFlow());
      this.trickButton.className='fp-trick-next';
      this.gustButton=cmd('',()=>this.clock.nextGust());
      this.gustButton.hidden=true;this.gustButton.style.gridColumn='1 / -1';
      this.arcadeHint=document.createElement('small');
      this.arcadeHint.setAttribute('role','status');
      this.arcadeControls=document.createElement('div');
      this.arcadeControls.className='fp-arcade';
      this.arcadeControls.setAttribute('role','group');
      this.arcadeControls.setAttribute('aria-label',t('fp.arcadeGroup'));
      this.arcadeControls.append(this.flowButton,this.trickButton,this.arcadeHint,this.gustButton);
      this.arcadeStart=cmd(t('fp.arcadeStart'),()=>this.clock.reset('arcade'));
      this.arcadeStart.className='fp-arcade-start';
      this.hookButton=cmd(t('fp.hook'),()=>this.clock.toggleHook());
      controls.append(
        runway, approach,
        this.arcadeStart,this.hookButton,
        cmd(t('ui.back'), onExit)
      );
      // A foldout keeps map and aircraft choices within reach on short screens.
      const setup=cmd(t('fp.setup'),()=>this.setSetupOpen(!this.setupOpen));
      this.setupButton=setup;
      setup.className='fp-setup';
      setup.setAttribute('aria-expanded','false');
      setup.setAttribute('aria-controls',head.id);
      setup.setAttribute('aria-label',[t('fp.region'),t('fp.aircraft'),t('fp.fields')].join(' · '));
      controls.append(setup);
      controls.addEventListener('click',e=>{if(e.target!==setup)this.setSetupOpen(false)});
      const center = document.createElement('i'); center.className = 'fp-centre'; center.setAttribute('aria-hidden','true');
      this.root.append(head, panel, controls, this.arcadeControls, center);
      canvas.parentElement!.append(this.root);
      document.body.classList.add('flight-practice-open');
      document.addEventListener('visibilitychange',this.suspendPractice);
      input.setFlightPractice(true);
      input.setKind('air');
      input.setEnabled(true);
      this.clock.reset('runway');
      carryPracticeView(this.clock,initialView,!!this.plane?.cockpit);
      this.resize();
      this.frame(0);
      controls.querySelector('button')?.focus({preventScroll:true});
      onSelected?.(region,this.clock.plane.id);
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  private build(world: World, def:VehicleDef) {
    const gfx = {...settings.gfx, shadows: 0 as const, waterReflections:'sky' as const};
    this.sky = new SkySystem(this.scene, this.renderer, envForTime(world.def.env,'day'), gfx);
    this.scene.environment = this.sky.envRT?.texture ?? null;
    this.terrain = new Terrain(world, gfx);
    this.env = new Environment3D(world, gfx, false);
    this.water = new Water(world, this.sky, false, 0, gfx.effects);
    this.plane = createModel(def.id, ownSkin(def.id, settings.skins[def.id]), true, false);
    if (settings.formation !== false) this.formation = DisplayFormation.create(def, settings.skins[def.id], this.scene);
    this.ships=carriersByMap(world.def.id).map(c=>carrierArt(c));
    this.scene.add(this.terrain.group, this.env.group, this.water.mesh, this.plane.root,...this.ships,this.trailArt.mesh);
    this.serviceCart=new InspectionCart();this.scene.add(this.serviceCart.group);
    if(world.def.id==='snow-strait'){
      this.tracks=new SnowTracks();this.scene.add(this.tracks.marks);
    }
  }

  // Keep the original T-4 optics and modelling. On entering the phone seat,
  // move the entire view (including its centre marker) just far enough to clear
  // the actual top pad row. Never read layout in the steady-state render loop.
  private frameSeat(active:boolean) {
    if(active===this.phoneSeat)return;
    this.phoneSeat=active;
    this.cam.clearViewOffset();
    this.root.style.removeProperty('--fp-lift');
    if(!active)return;
    const pad=document.querySelector('#touch .b-spd0');
    const mesh=this.plane?.root.getObjectByName(PANEL_ID);
    if(!pad||!(mesh instanceof THREE.Mesh))return;
    const vertices=mesh.geometry.getAttribute('position'),p=new THREE.Vector3();
    const inverse=this.clock.state.q.clone().invert();
    let low=0;
    for(let i=0;i<vertices.count;i++){
      p.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld).sub(this.cam.position).applyQuaternion(inverse);
      if(p.z>0)low=Math.max(low,-p.y/p.z);
    }
    const edge=innerHeight*.5*(1+low/Math.tan(this.cam.fov*Math.PI/360));
    const lift=Math.ceil(edge+8-pad.getBoundingClientRect().top);
    if(lift<=0)return;
    this.cam.setViewOffset(innerWidth,innerHeight,0,lift,innerWidth,innerHeight);
    this.root.style.setProperty('--fp-lift',lift+'px');
  }

  resize() {
    this.frameSeat(false);
    this.cam.aspect = innerWidth / Math.max(1, innerHeight);
    this.cam.updateProjectionMatrix();
  }

  private stepPractice(dt:number){
    // The setup toggle is portrait-only. Never stay paused if resizing hides it.
    if(this.setupOpen&&!this.compactSetup())this.setSetupOpen(false);
    if(this.setupOpen || document.hidden)return 0;
    if(this.skipResumedFrame){this.skipResumedFrame=false;return 0;}
    this.input.setEnabled(true);
    // A foreground hitch used to render 200 ms of effects but move the
    // aircraft by just 120 ms. Feed the real input/solver bounded slices.
    // Ordinary frames keep their old ordering; never replay a background gap.
    const elapsed=Number.isFinite(dt)?Math.min(.35,Math.max(0,dt)):0;
    const count=elapsed>.12?Math.ceil(elapsed*60):1;
    for(let i=0;i<count;i++)this.clock.frame(elapsed/count);
    return elapsed;
  }

  frame(dt: number) {
    // The browser can still deliver animation callbacks while the page is
    // hidden. Do not submit a frozen scene or touch retired scene resources.
    if(this.off)return;
    if(document.hidden){
      this.skipResumedFrame=true;
      this.timings.reset();
      this.sound.stop();
      return;
    }
    dt=this.stepPractice(dt);
    const now = this.clock, plane = this.plane!;
    const frames=this.timings.collect(document.hidden?0:dt);
    if(frames)this.perf.textContent=frames.fps+' FPS · P95 '+frames.p95+' ms';
    if(this.modelButton){
      const label=t(this.clock.physics?'fp.model.physics':'fp.model.classic');
      if(this.modelButton.textContent!==label)this.modelButton.textContent=label;
      this.modelButton.setAttribute('aria-pressed',String(!!this.clock.physics));
      this.modelButton.title=t('fp.model.help');
    }
    if(this.trailButton)this.trailButton.setAttribute('aria-pressed',String(!!settings.flightTrail));
    if(this.fuelButton)this.fuelButton.setAttribute('aria-pressed',String(!!settings.practiceFuel));
    if(this.flameSwitch){
      this.flameSwitch.hidden=!this.canDemo();
      this.flameSwitch.setAttribute('aria-pressed',String(this.flameDemo));
      this.flameSwitch.title=t('fp.plumeHelp');
    }
    const s = now.state;
    if(this.inspectButton){
      const pressed=String(now.inspectView);
      if(this.inspectButton.getAttribute('aria-pressed')!==pressed){
        this.inspectButton.setAttribute('aria-pressed',pressed);
        this.root.classList.toggle('fp-inspecting',now.inspectView);
      }
      this.inspectButton.disabled=s.crashed&&!now.inspectView;
    }
    this.hookT+=(Number(now.hookDown)-this.hookT)*Math.min(1,dt*8);
    showHook(plane.root,this.hookT);
    if(this.hookButton){
      this.hookButton.hidden=!now.carrier;
      this.hookButton.disabled=now.caught||s.crashed;
      this.hookButton.setAttribute('aria-pressed',String(now.hookDown));
      const label=t(now.hookDown?'fp.hookDown':'fp.hook');
      if(this.hookButton.textContent!==label)this.hookButton.textContent=label;
    }
    if(this.flowButton&&this.trickButton&&this.arcadeHint&&this.arcadeControls&&this.arcadeStart){
      this.flowButton.setAttribute('aria-pressed',String(now.flow));
      this.arcadeControls.hidden=this.arcadeStart.hidden=!!now.carrier;
      const ready=now.flowAvailable;
      this.flowButton.disabled=this.trickButton.disabled=!ready;
      const phys=!!now.physics;
      this.flowButton.setAttribute('aria-pressed',String(phys?now.pst:now.flow));
      if(phys)this.trickButton.disabled=false;
      const label=phys?t(now.pst?'fp.pstOn':'fp.pst'):t(now.flow?'fp.flowOn':'fp.flow');
      const move=phys?t('fp.loadLabel',{load:t('fp.load.'+now.load)}):t('fp.trickLabel',{move:t('fp.trick.'+now.flowMove)});
      const help=phys?t(now.pst?'fp.pstHint':ready?'fp.pstReady':'fp.arcadeWait'):t(now.flow?'fp.trickHint.'+now.flowMove:ready?'fp.arcadeReady':'fp.arcadeWait');
      if(this.flowButton.textContent!==label)this.flowButton.textContent=label;
      if(this.trickButton.textContent!==move)this.trickButton.textContent=move;
      if(this.arcadeHint.textContent!==help)this.arcadeHint.textContent=help;
      if(this.gustButton){
        this.gustButton.hidden=!!now.physics||!!now.carrier||!ready||!now.flow||now.flowMove!=='leaf';
        const gust=t('fp.gust.'+now.flowGust);
        if(this.gustButton.textContent!==gust)this.gustButton.textContent=gust;
      }
    }

    if(now.plane.id==='heron'&&!this.trainerChute){
      this.trainerChute=new TrainerChute();this.scene.add(this.trainerChute.object);
    }
    this.trainerChute?.update(now,dt);
    const chuteNote=now.plane.id==='heron'&&now.selected==='approach'&&!now.carrier&&
      (this.trainerChute?.object.visible||now.stage==='flying')?t(this.trainerChute?.object.visible?'fp.chuteShown':'fp.chuteHint'):'';
    if(this.chuteHint.textContent!==chuteNote)this.chuteHint.textContent=chuteNote;
    this.chuteHint.hidden=!chuteNote;
    this.serviceCart?.update(now);
    if(this.serviceButton){
      this.serviceButton.hidden=this.setupOpen||!now.serviceEligible;
      this.serviceButton.setAttribute('aria-disabled',String(now.serviceTime>0||now.serviceDone));
    }

    if(this.longRollButton&&this.longRollHint){
      this.longRollButton.hidden=this.setupOpen||now.longRoll!=='off'||!now.longRollAvailable;
      this.longRollHint.hidden=this.setupOpen||now.longRoll==='off'||now.landed||s.crashed;
      const hint=now.longRoll==='off'?'':t('fp.longRoll.'+now.longRoll);
      if(this.longRollHint.textContent!==hint)this.longRollHint.textContent=hint;
    }

    if(this.takeoffBoostButton){
      this.takeoffBoostButton.hidden=this.setupOpen||!now.runwayPowerAvailable;
      const pressed=String(now.takeoffBoost);
      if(this.takeoffBoostButton.getAttribute('aria-pressed')!==pressed)this.takeoffBoostButton.setAttribute('aria-pressed',pressed);
      const power=t(now.takeoffBoost?'fp.takeoffBoost':'fp.takeoffNormal');
      if(this.takeoffBoostButton.textContent!==power)this.takeoffBoostButton.textContent=power;
    }
    if (this.input.touchActive) this.input.markSpeed(now.throttle < .05 ? 0 : now.throttle < .76 ? 1 : 2);
    this.rollout.update(now, getLang(), this.setupOpen);
    const surface=now.landingSurface;
    const stripStatus=surface==='off'?'fp.landingOff':surface==='left'?'fp.landingLeft':
      surface==='returned'?'fp.landingReturned':surface==='on'?'fp.landingOn':null;
    const stage = now.serviceEligible && now.serviceTime>0 ? t('fp.serviceBusy',{sec:Math.ceil(now.serviceTime-1e-6)}) :
      now.serviceEligible && now.serviceDone ? t('fp.serviceDone') :
      t(now.gearFailed?'fp.gearFailed':now.roughSnow&&!s.crashed?'fp.snowRunoff':now.caught&&!s.crashed?(now.stage==='stopped'?'fp.deckStopped':'fp.deckCaught'):'fp.' + now.stage);
    const landingText=stripStatus&&!(now.serviceEligible&&(now.serviceTime>0||now.serviceDone))?
      stage+' · '+t(stripStatus):stage;
    if (this.status.textContent !== landingText) this.status.textContent = landingText;
    const agl = Math.max(0, s.y - now.world.groundAt(s.x,s.z,s.y) - gearHeight(now.plane));
    const telem=this.telemetry.frame(s,dt);
    let details = t('fp.readout', {s:rolloutSpeed(now),h: Math.round(agl),p: Math.round(now.throttle*100), g:t(s.gear?'fp.down':'fp.up')})+' · '+practiceTelemetryLabel(getLang(),telem);
    if(now.physics&&!s.onGround&&!s.crashed){
      const o=now.physics.out,w=now.physics.watch,lang=getLang(),li=lang==='zh-CN'?0:lang==='ja'?1:2;
      const man=w.current??(w.events.length&&now.clock-w.events[w.events.length-1].t<3?w.events[w.events.length-1].name:null);
      details+=' · '+t('fp.alpha',{a:Math.round(o.alpha*180/Math.PI)})+(man?' · '+MANEUVER_LABEL[man][li===1?2:li===2?1:0]:'');
    }
    const fuel=now.fuelFraction;
    if(fuel!==undefined)details=(now.engineOut?t('fp.fuelOut'):t('fp.fuelLeft',{p:Math.ceil(fuel*100)}))+' · '+details;
    const displayed=now.longRoll==='off'||now.landed?details:details+' · '+t('fp.longRoll.distance',{m:Math.round(now.longRollMeters)});
    if(this.readout.textContent!==displayed)this.readout.textContent=displayed;

    plane.root.position.set(s.x,s.y,s.z);
    plane.root.quaternion.copy(s.q);
    if(now.gearFailed||Math.abs(now.runwayLean)>.02){
      const shiver=now.gearFailed?.24:Math.sin(now.clock*24)*.033;
      plane.root.quaternion.multiply(this.feedbackRotation.setFromAxisAngle(this.rollAxis,now.runwayLean*shiver));
      if(now.gearFailed)plane.root.position.y-=.42;
    }
    // Clicks can reset the checkpoint between frames as well as during input polling.
    if (s !== this.lastState) {plane.anim.gearT = +s.gear;this.tracks?.reset();this.clearance.reset();this.cloudCue.dispose();this.tailPaint.clear();}
    if(this.tracks&&now.roughSnow&&s.onGround)this.tracks.drop(now.world,s.x,s.z,s.yaw,now.plane.size);
    this.lastState = s;
    // Keep the unarmed Kestrel wheel animation on the same active practice clock
    // as its pose, without advancing other effects or counting the background gap.
    const artDt=Math.min(.05,dt);
    this.canopySwitch?.bind(s.onGround&&s.speed<1?plane.canopyHinge:undefined,!this.setupOpen&&!document.hidden&&!s.crashed);
    const engineOn=!s.crashed&&!this.setupOpen;
    const reheat=(this.flameDemo||this.input.c.ab||(now.runwayPowerAvailable&&now.takeoffBoost))&&this.canDemo();
    const animIn={engineOn,canopyOpen:this.canopySwitch?.open??false,cp:s.cp,cr:s.cr,cy:s.cy,vecP:s.nzp,vecY:s.nzy,thr:s.thr,ab:engineOn&&reheat&&s.thr>.9,gear:s.gear,ground:s.onGround,brk:s.brk,speed:s.speed,stall:now.plane.stall??50,t:now.clock,haze:!s.crashed&&!now.cockpit&&!this.setupOpen&&(settings.gfx.effects??'high')==='high'};
    animateAir(plane,animIn,artDt,now.plane.id==='kestrel'?dt:artDt);
    if (now.inspectView && glbName(now.plane.id, 'en')) this.rollout.inspect(now, plane, !!glbJets[now.plane.id]?.fixed);
    // display-team wingmen hold the diamond only in the air, clear of the ground
    this.formation?.frame(now.clock,plane.root.position,plane.root.quaternion,!s.onGround&&!s.crashed&&agl>12&&!this.setupOpen,{...animIn,canopyOpen:false,ground:false,vecP:undefined,vecY:undefined},artDt);
    poseTrainerNozzleArt(now.plane.id,plane,s.cp,s.cy,!s.crashed&&!this.setupOpen);
    this.tailPaint.frame(now.plane.id,plane,s.thr,dt,!s.crashed&&!this.setupOpen&&!document.hidden);
    if(now.gearFailed){
      const legs=plane.gearParts.filter(x=>!x.door);
      const g=legs[now.runwayLean<0?1:Math.max(1,legs.length-1)];
      if(g)g.o.quaternion.multiply(this.feedbackRotation.setFromAxisAngle(g.ax,.60));
    }
    this.focus.copy(plane.root.position);
    // post-stall flight: the camera follows the flight path, pulls back and rises so the raised nose shows
    const hint=now.camHint,yaw = now.cameraYaw+now.lookYaw,pitch = now.lookPitch,d = (Math.max(now.wide ? 58 : 30, now.plane.size*(now.wide?2.05:1.33)))*settings.chaseDist*hint.dist;
    this.direction.set(Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(yaw)*Math.cos(pitch));
    this.cam.position.copy(this.focus).addScaledVector(this.direction,-d);
    this.cam.position.y += d*(.14+hint.lift);
    const inspect=now.inspectView;
    const internal=!inspect&&now.cockpit&&!!plane.cockpit;
    const viewMode=inspect?3:internal?2:now.wide?1:0;
    if(viewMode!==this.viewMode){this.clearance.reset();this.viewMode=viewMode;}
    showPilotHead(plane.pilotHead,internal);
    this.sound.frame(now.plane.id==='heron'||isGlbProp(now.plane.id)?'prop':'jet',s.thr,s.speed,internal,!this.setupOpen&&!s.crashed&&!document.hidden);
    this.cam.near=internal?.095:.8;
    this.cam.fov=settings.fov; // also restore the normal lens on leaving the seat
    if(internal){
      plane.root.updateMatrixWorld(true);
      cockpitEye(this.cam.position,this.cam.quaternion,plane.cockpit!,s.q,now.lookYaw,now.lookPitch);
      this.cam.fov=practicePanelFov(this.cam.position,s.q,now.plane.id,this.cam.aspect,settings.fov);
      this.panel.interiorDetail=settings.gfx.effects==='low'?1:0;
      this.panel.groundY=Math.max(0,now.world.groundAt(s.x,s.z,s.y))+gearHeight(now.plane);
      this.panel.show(plane.root,panelStyle(now.plane.id,plane.skin),
        {speed:s.speed,y:s.y,yaw:s.yaw,pitch:s.pitch,roll:s.roll,thr:s.thr,gear:s.gear,hook:now.hookDown,caught:now.caught,
         vx:s.vx,vy:s.vy,vz:s.vz,q:s.q,mach:s.mach,ab:s.ab,brk:s.brk,onGround:s.onGround,sink:s.sink,fuelFrac:now.fuelFraction,
         aoa:now.physics&&!s.onGround&&!s.crashed?now.physics.out.alpha:undefined},now.clock,false,this.course,
        {id:now.plane.id,seat:plane.cockpit!,hinge:plane.canopyHinge});
    }else {
      this.panel.hide();
      const f=now.field,w=now.world;
      if(inspect){
        this.cam.fov=practiceInspectShot(this.cam.position,this.inspectAim,this.focus,now.plane.size,
          now.inspectBearing+now.lookYaw,now.lookPitch,this.cam.aspect,settings.fov);
      }
      trimAirCamera(this.cam.position,this.focus,now.carrier?{
        groundAt:(x,z,y)=>w.groundAt(x,z,y),
        pointInBuilding:(x,y,z)=>carrierBlocksCamera(f,x,y,z)||w.pointInBuilding(x,y,z)
      }:w,this.clearance,dt);
      if(inspect)this.cam.lookAt(this.inspectAim);
      else this.cam.lookAt(this.focus.x+this.direction.x*95,this.focus.y+this.direction.y*85+3,this.focus.z+this.direction.z*95);
    }
    this.frameSeat(internal && now.plane.id==='t4' && this.input.touchActive &&
      innerWidth<=540 && innerHeight>=innerWidth);
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(this.cam.projectionMatrix,this.cam.matrixWorldInverse));
    this.terrain!.update(this.cam.position,this.frustum);
    this.env!.update(now.clock,this.cam.position);
    const look=weatherAt(now.world.def.id+'|practice',now.clock,this.sky!.env);
    this.sky!.setWeather(look);
    if(internal||s.onGround||s.crashed)this.cloudCue.dispose();
    else this.cloudCue.draw(plane.root,now.plane.size,machAt(s.speed,s.y),agl,0,
      Math.min(1,look.cloud*.77+look.rain*.56),dt,true,now.clock,this.sky!.lightLevel);
    this.water!.setWeather(look,this.sky!);
    const weather=t('weather.'+look.phase);
    if(this.weather.textContent!==weather)this.weather.textContent=weather;
    this.sky!.update(Math.min(.12,dt),this.cam,this.focus);
    this.trailArt.update(now.trail,this.cam,!!settings.flightTrail&&!this.setupOpen&&!now.inspectView);
    this.water!.update(now.clock,this.cam.position);
    this.renderer.setRenderTarget(null);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0,0,innerWidth,innerHeight);
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=this.sky!.env.exposure;
    // The visible wheels can cross the strip before the first grounded frame.
    if (now.plane.id === 'xb70' && !now.carrier && !s.crashed && !now.gearFailed &&
        s.gear && plane.anim.gearT >= 1 && agl < now.plane.size && insideDeck(now.field, s.x, s.z)) {
      const stripY = now.field.y + 0.12; // Match the painted surface in Environment3D.buildRunways.
      return drawXb70OnRunway(plane.root, this.cam, stripY, () => this.renderer.render(this.scene, this.cam));
    }
    this.renderer.render(this.scene,this.cam);
  }

  dispose() {
    if (this.off) return;
    this.off = true;
    disposeHazeScreen();
    document.removeEventListener('visibilitychange',this.suspendPractice);
    this.picker.cancel();
    this.sound.stop();
    this.input.setEnabled(false);
    this.input.setFlightPractice(false);
    this.input.setKind('none');
    this.root.remove();
    document.body.classList.remove('flight-practice-open');
    this.canopySwitch?.dispose();
    this.panel.dispose();
    this.tracks?.dispose();
    this.serviceCart?.dispose();
    this.trainerChute?.dispose();
    this.cloudCue.dispose();
    if(this.plane)disposeModel(this.plane);
    this.formation?.dispose(); this.formation = null;
    this.water?.dispose();
    this.env?.dispose();
    if (this.terrain) this.terrain.material.map?.dispose();
    this.terrain?.dispose();
    this.sky?.dispose();
    if(this.sky){this.sky.sky.geometry.dispose();this.sky.sky.material.dispose();}
    for(const ship of this.ships) disposeCarrier(ship);
    // instance-matrix buffers are freed only by InstancedMesh.dispose(), not with the geometry
    this.scene.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
    this.scene.clear();
  }
}
