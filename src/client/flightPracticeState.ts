import {runoff} from './runoffPractice';
// An isolated landing exercise. No transport, match, targeting or weapon imports.
import { Euler, Vector3 } from 'three';
import { approach, approachAngle, clamp } from '../shared/noise';
import { gearHeight, newInput, newState, stepAir, forwardOf, type PracticeAirPath } from '../shared/physics';
import type { VehicleDef } from '../shared/vehicles';
import type { World } from '../shared/world';
import type { Input } from './input';
import {carrierFor, deckPoint, insideDeck} from './carrierPractice';
import {deckReady} from './flightRoster';
import {flowMoves,mayUseFlow,PracticeTrick,type FlowMove} from './practiceFlow';
import {PhysicsFlight,LOAD_ORDER} from '../shared/flight/v165';
import {cameraHint,type CameraHint} from '../shared/flight/camera';
import {Trail} from '../shared/flight/trajectory';
import type {LoadName} from '../shared/flight/profile';
import {AIRFRAMES} from '../shared/flight/airframes';
import {LOADS} from '../shared/flight/profile';

/** Specific fuel consumption, kg per newton of thrust per hour: typical published values (dry, afterburner). */
const SFC_DRY=.075,SFC_AB=.19;

export type FlightCheckpoint = 'runway' | 'approach' | 'arcade';
export type FlightStage = 'parked' | 'flying' | 'taxi' | 'rolling' | 'stopped' | 'retry';
export class FlightPracticeState {
  private fieldIndex = 0;
  get field() { return this.world.airfields[this.fieldIndex]; }
  get carrier(){return carrierFor(this.field);}
  hookDown=false;
  caught=false;
  roughSnow=false;
  gearFailed=false;
  runwayLoad=0;
  runwayLean=0;
  state;
  throttle = 0;
  flow = false;
  flowMove: FlowMove = 'free';
  flowGust=0;
  nextGust(){if(this.flow&&this.flowMove==='leaf'&&this.flowAvailable)this.flowGust=(this.flowGust+1)%3;}
  private readonly trick = new PracticeTrick();
  private stuntPath?: PracticeAirPath;
  clock = 0;
  cameraYaw = 0;
  lookYaw = 0;
  lookPitch = 0;
  wide = false;
  cockpit = false;
  inspectView = false;
  inspectBearing = 0;
  landed = false;
  private touchdownInside: boolean | null = null;
  /** Compare first contact with the player's current location on the selected
   * land strip. Aircraft movement is untouched; deck scoring stays separate. */
  get landingSurface(): 'on'|'off'|'left'|'returned'|null {
    if(this.carrier||!this.landed||!this.state.onGround||this.state.crashed||this.touchdownInside===null)return null;
    const inside=insideDeck(this.field,this.state.x,this.state.z);
    return this.touchdownInside ? (inside?'on':'left') : (inside?'returned':'off');
  }
  serviceTime = 0;
  serviceDone = false;
  /** Optional realistic fuel (setting, off by default): fuel on board in kg, and whether the engines have run dry.
   * Only this solo practice burns fuel; matches and online play are untouched. Mass and handling are not changed. */
  readonly fuelBurn:boolean;
  readonly fuelCap:number;
  fuel=0;
  engineOut=false;
  private fuelStart=1;
  /** fuel on board as a share of full tanks, or undefined when fuel is not simulated for this aircraft */
  get fuelFraction(){return this.fuelBurn&&this.fuelCap>0?this.fuel/this.fuelCap:undefined;}
  private refuel(){this.fuel=this.fuelCap*this.fuelStart;this.engineOut=false;}
  private burn(thr:number,ab:boolean,dt:number){
    const a=AIRFRAMES[this.plane.id];if(!this.fuelBurn||!a||this.engineOut)return;
    // thrust estimate for all engines: idle about 5 % of military power
    const newtons=a.n*1000*(ab?a.abKN:a.dryKN*Math.max(.05,thr));
    this.fuel=Math.max(0,this.fuel-newtons*(ab?SFC_AB:SFC_DRY)*dt/3600);
    if(this.fuel<=0)this.engineOut=true;
  }
  longRoll:'off'|'waiting'|'ready'|'early'|'complete'|'cancelled'='off';
  longRollMeters=0;
  takeoffBoost=false;
  private longRollStart=0;
  selected: FlightCheckpoint = 'runway';

  /** Post-stall physics flight model (shared/flight). Off = the classic arcade model and its freestyle poses. */
  readonly physics: PhysicsFlight | null;
  /** chase-camera hint while the nose is far off the flight path */
  readonly camHint: CameraHint = {heading:0,dist:1,lift:0,weight:0};
  /** the path actually flown, for the trajectory line */
  readonly trail = new Trail(14);
  constructor(readonly world: World, readonly plane: VehicleDef, readonly input: Input, opts: {physics?: boolean; load?: LoadName; fuel?: boolean} = {}) {
    if (!this.field) throw new Error('No practice runway');
    this.physics = opts.physics ? new PhysicsFlight(plane, opts.load ?? 'clean') : null;
    const air=AIRFRAMES[plane.id];
    this.fuelBurn=!!opts.fuel&&!!air;this.fuelCap=air?.fuel??0;
    // the physics model's load sets the starting fuel; the classic model starts with full tanks
    this.fuelStart=this.physics?LOADS[opts.load??'clean'].fuel:1;this.refuel();
    this.state = this.checkpoint('runway');
  }
  /** Post-stall mode (limiter opened) is on. */
  get pst(){return !!this.physics?.pst;}
  get load():LoadName{return this.physics?.load??'clean';}
  /** Cycle the practice load (fuel and stores mass only; no weapons are drawn). */
  nextLoad(){if(!this.physics)return;const i=LOAD_ORDER.indexOf(this.physics.load);this.physics.setLoad(LOAD_ORDER[(i+1)%LOAD_ORDER.length]);this.fuelStart=LOADS[this.physics.load].fuel;this.refuel();}

  private checkpoint(mode: FlightCheckpoint) {
    const f = this.field;
    const arcade=mode==='arcade';
    const airborne = mode !== 'runway';
    const deck=!!this.carrier;
    const start = f.length * (deck ? (airborne ? .44 : .40) : (airborne ? .37 : .32));
    const x = f.x - Math.sin(f.heading) * start, z = f.z - Math.cos(f.heading) * start;
    const s = newState(this.plane, x, this.world.groundAt(x, z) + gearHeight(this.plane) + (arcade ? 510 : airborne ? deck ? 5.5 : 9 : 0), z, f.heading);
    s.onGround = !airborne;
    if (airborne) {
      s.speed = Math.max(93, (this.plane.stall ?? 50) * 1.47);
      const slope=arcade?0:deck?.055:.035;
      s.q.setFromEuler(new Euler(slope, f.heading, 0, 'YXZ'));
      s.pitch = -slope;
      if(arcade){s.gear=false;s.thr=.48;}
    }
    return s;
  }

  selectField(index: number) {
    if (index === this.fieldIndex || !this.world.airfields[index] || (carrierFor(this.world.airfields[index])&&!deckReady(this.plane.id))) return;
    this.fieldIndex = index;
    this.reset(this.selected);
  }

  reset(mode: FlightCheckpoint) {
    if(mode==='arcade'&&this.carrier)mode='runway';
    this.selected = mode;
    this.state = this.checkpoint(mode);
    this.throttle = mode==='arcade'?.48:0;
    this.flow = false;
    this.flowGust=0;
    this.trick.clear();
    if(this.physics){this.physics.pst=false;this.physics.release();}
    this.trail.clear();
    this.stuntPath=undefined;
    this.landed = false;this.touchdownInside=null;
    this.serviceTime=0;this.serviceDone=false;this.refuel();
    this.longRoll='off';this.longRollMeters=0;this.longRollStart=0;this.takeoffBoost=false;
    this.hookDown=!!this.carrier&&mode==='approach';
    this.caught=false;
    this.roughSnow=false;this.gearFailed=false;this.runwayLoad=0;this.runwayLean=0;
    this.inspectView=false;
    this.centre();
    this.input.releaseAll();
  }

  toggleHook(){if(this.carrier&&deckReady(this.plane.id)&&!this.state.crashed&&!this.caught)this.hookDown=!this.hookDown;}

  get runwayPowerAvailable(){
    return this.plane.id==='kestrel'&&this.world.def.id==='practice-isles'&&!this.carrier
      &&this.field.length>=1400&&this.selected==='runway'&&!this.landed&&this.state.onGround&&!this.state.crashed;
  }
  toggleTakeoffBoost(){
    if(this.runwayPowerAvailable)this.takeoffBoost=!this.takeoffBoost;
  }

  get longRollAvailable(){
    const f=this.field,s=this.state,p=deckPoint(f,s.x,s.z);
    return this.plane.id==='kestrel'&&this.world.def.id==='practice-isles'&&!this.carrier&&f.length>=1400
      &&this.selected==='runway'&&this.stage==='parked'&&this.throttle<.05
      &&Math.abs(p.along+.32*f.length)<4&&Math.abs(p.side)<3;
  }

  startLongRoll(){
    if(this.longRoll!=='off'||!this.longRollAvailable)return false;
    this.longRollStart=deckPoint(this.field,this.state.x,this.state.z).along;
    this.longRoll='waiting';
    return true;
  }

  /** Progress signs only. Never reads or changes the pilot's controls. */
  private observeLongRoll(wasGrounded:boolean){
    if(this.longRoll!=='waiting'&&this.longRoll!=='ready')return;
    const f=this.field,s=this.state,p=deckPoint(f,s.x,s.z);
    this.longRollMeters=Math.max(0,p.along-this.longRollStart);
    if(s.crashed||this.gearFailed||!wasGrounded||Math.abs(p.side)>f.width*.36||p.along<-.37*f.length||p.along>f.length*.45){
      this.longRoll='cancelled';return;
    }
    if(!s.onGround){this.longRoll=p.along>=-.14*f.length?'complete':'early';return;}
    if(p.along>=-.14*f.length)this.longRoll='ready';
  }

  /** Optional virtual walkaround after a land-strip touchdown, not a flight or damage assist. */
  get serviceEligible(){
    const s=this.state;
    return !this.carrier && this.landed && !this.gearFailed && s.gear && s.speed<=1e-5 && this.stage==='stopped' && this.throttle<.05
      && insideDeck(this.field,s.x,s.z);
  }

  startService(){
    if(!this.serviceEligible || this.serviceDone || this.serviceTime>0)return false;
    this.serviceTime=5;
    return true;
  }

  get flowAvailable() {
    const s=this.state,h=s.y-this.world.groundAt(s.x,s.z,s.y)-gearHeight(this.plane);
    return !this.carrier&&mayUseFlow(h,s.onGround,s.gear,s.crashed);
  }

  toggleFlow() {
    if(this.physics){this.physics.pst=!this.physics.pst&&this.flowAvailable;return;}
    this.flow = !this.flow && this.flowAvailable;
    if(!this.flow)this.trick.clear();
  }

  nextFlow() {
    if(this.physics){this.nextLoad();return;}
    if(!this.flowAvailable)return;
    const active=this.flow;
    this.flow=true;
    this.flowMove=flowMoves[(flowMoves.indexOf(this.flowMove)+(active?1:0))%flowMoves.length];
  }

  centre() {
    this.cameraYaw = this.state.yaw;
    this.inspectBearing = this.state.yaw;
    this.lookYaw = this.inspectView ? .93 : 0;
    this.lookPitch = this.inspectView ? .37 : 0;
  }
  toggleInspection() {
    if(!this.inspectView&&this.state.crashed)return;
    this.inspectView=!this.inspectView;
    this.centre();
    this.input.cancelPracticeDrag();
  }

  frame(dt: number) {
    dt = clamp(dt, 0, .12);
    this.clock += dt;
    this.input.poll();
    for (const a of this.input.takeActions()) {
      switch (a) {
        case 'practiceRunway': this.reset('runway'); return;
        case 'practiceApproach': this.reset('approach'); return;
        case 'practiceArcade': if(!this.carrier){this.reset('arcade');return;} break;
        case 'practiceFlow': this.toggleFlow(); break;
        case 'practiceTrick': this.nextFlow(); break;
        case 'frontView': this.centre(); this.input.cancelPracticeDrag(); break;
        case 'camera': if(this.inspectView){this.toggleInspection();break;} if (this.cockpit) this.cockpit=false; else if (this.wide){this.wide=false;this.cockpit=true;} else this.wide=true; this.centre(); this.input.cancelPracticeDrag(); break;
        case 'gear': if (!this.state.onGround && !this.state.crashed) this.state.gear = !this.state.gear; break;
        case 'spd0': this.throttle = 0; break;
        case 'spd1': this.throttle = .5; break;
        case 'spd2': case 'spd3': this.throttle = 1; break;
      }
    }
    const c = this.input.c, look = this.input.consumeLook(), s = this.state;
    // A frame may receive one browser drag update or several. Apply their
    // displacement once; only the view limits, never frame rate, cap the turn.
    if(this.inspectView){
      // Full wrap-around orbit. No input means no view movement, even while
      // the aircraft turns, and no angle normalisation drift over time.
      if(look.dx){
        const yaw=this.lookYaw-look.dx*.0022;
        this.lookYaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));
      }
      if(look.dy)this.lookPitch=clamp(this.lookPitch+look.dy*.0022,-.28,.94);
    }else{
      this.lookYaw = clamp(this.lookYaw - look.dx * .0022, -1.5, 1.5);
      this.lookPitch = clamp(this.lookPitch - look.dy * .0022, -.6, .5);
    }
    this.throttle = clamp(this.throttle + c.throttleAxis * dt * .7 - look.w * .05, 0, 1);
    if (!s.crashed && dt > 0) {
      const inp = newInput();
      inp.throttle = this.throttle;
      inp.steer = s.onGround ? c.steer : 0;
      inp.ab = !!c.ab;
      inp.brake = c.brake || (s.onGround && this.throttle < .05);
      const sub = Math.ceil(dt / (1 / 60));
      for (let i = 0; i < sub && !s.crashed; i++) {
        const prev = s.onGround;
        const tick=dt/sub, f=this.field, deck=this.carrier;
        if(this.flow&&!this.flowAvailable){this.flow=false;this.trick.clear();}
        const special=this.flow&&this.flowMove!=='free';
        const pitch=s.cp,roll=s.cr;
        inp.pitch=special?0:c.pitch;
        inp.roll=special?0:c.roll;
        // The solo pose owns pitch and roll, not the player's yaw key.
        inp.yaw=c.yaw;
        // Snapshot travel *before* changing the nose. Retain it after
        // mode exit until it smoothly catches up; no teleport or reset.
        if (special && (Math.abs(c.pitch)>.005 || Math.abs(c.roll)>.005) && !this.stuntPath) {
          const direction=new Vector3(s.vx,s.vy+s.sink,s.vz);
          if(direction.lengthSq()<1e-6)forwardOf(s.q,direction);
          this.stuntPath={direction:direction.normalize(),influence:0,leafSlip:0};
        }
        if(this.flow){
          const drag=this.trick.step(s.q,this.flowMove,{roll:c.roll,pitch:c.pitch},tick,this.flowGust);
          if(drag)s.speed*=Math.exp(-drag*tick);
        }
        // Arcade-only deck assists; never in the base flight solver or online.
        if(deck&&prev&&insideDeck(f,s.x,s.z)&&!this.landed&&inp.pitch>.35&&this.throttle>.69&&!inp.brake){
          s.speed=Math.min((this.plane.stall??50)*1.48,s.speed+39*tick);
        }
        // Two intentional arcade profiles for this fictional trainer, never
        // a real take-off model. Pilot retains pitch, steering and braking.
        const station=this.runwayPowerAvailable?deckPoint(f,s.x,s.z):undefined;
        const inRun=!!station&&Math.abs(station.side)<f.width*.36&&station.along>=-.37*f.length&&station.along<f.length*.48;
        inp.throttle=this.throttle*(inRun&&!this.takeoffBoost?.25:1);
        if(this.stuntPath){
          this.stuntPath.leafSlip=approach(this.stuntPath.leafSlip,
            special && this.flowMove==='leaf' ? c.roll*Math.abs(c.pitch) : 0,tick*4);
          this.stuntPath.influence=approach(this.stuntPath.influence,
            special ? clamp(Math.max(Math.abs(c.pitch),Math.abs(c.roll),this.trick.deflection),0,1) : 0,tick*3.8);
        }
        if(this.engineOut)inp.throttle=0; // tanks dry: no thrust until refuelled
        else this.burn(inp.throttle,this.runwayPowerAvailable&&this.takeoffBoost&&inp.throttle>.77,tick);
        if(this.physics&&this.physics.owns(s,inp)){
          if(this.physics.pst&&!this.flowAvailable)this.physics.pst=false;
          this.physics.step(s,inp,tick,this.world);
        }else{
          if(this.physics)this.physics.release();
          s.nzp=undefined;s.nzy=undefined;
          // Selecting a solo trick does not disable the offline stall correction.
          // The stunt path itself gates passive correction while a pose is held;
          // once idle or easing out, bank cannot reverse the nose-down correction.
          stepAir(s, inp, this.plane, tick, this.world, undefined, true, this.stuntPath);
        }
        if(this.stuntPath && (s.onGround || s.crashed ||
          (this.stuntPath.influence<.001 && Math.abs(this.stuntPath.leafSlip)<.001 && this.stuntPath.direction.dot(forwardOf(s.q))>.99999)))this.stuntPath=undefined;
        this.observeLongRoll(prev);
        if(special){
          // Keep exterior surfaces and the cockpit indication in step with the
          // real input even when an arcade pose owns the attitude.
          s.cp=approach(pitch,c.pitch,tick*6);s.cr=approach(roll,c.roll,tick*6);
        }
        if(deck&&!s.crashed){
          const p=deckPoint(f,s.x,s.z),inside=insideDeck(f,s.x,s.z);
          if(!prev&&s.onGround&&inside&&this.hookDown&&Math.abs(p.side)<10&&p.along < f.length*.13) this.caught=true;
          if(this.caught&&s.onGround&&inside)s.speed=Math.max(0,s.speed-48*tick);
          if(prev&&!inside&&s.y < f.y+gearHeight(this.plane)+.9)s.crashed=true;
        }
        if(!deck&&prev&&!s.crashed&&(s.onGround||s.y-this.world.groundAt(s.x,s.z,s.y)-gearHeight(this.plane)<.50)){
          const off=runoff(this.world,f,s.x,s.z,s.speed,c.steer||c.yaw,tick,this.runwayLoad);
          this.roughSnow=off.snow;this.runwayLoad=off.level;this.runwayLean=off.lean;
          s.speed=Math.max(0,s.speed-off.drag);
          if(off.fail){
            this.gearFailed=true;
            s.speed=0;s.vx=s.vy=s.vz=0;s.crashed=true;
          }
        }else if(!s.crashed){this.roughSnow=false;this.runwayLoad=Math.max(0,this.runwayLoad-tick*.52);this.runwayLean*=Math.max(0,1-tick*3);}
        if (!prev && s.onGround && !s.crashed) {
          this.landed=true;this.serviceDone=false;
          this.touchdownInside=deck?null:insideDeck(f,s.x,s.z);
        }
        if (prev && !s.onGround) {this.landed=false;this.touchdownInside=null;}
      }
      if(this.flow&&!this.flowAvailable){this.flow=false;this.trick.clear();}
    }
    if(this.serviceTime>0){
      if(!this.serviceEligible)this.serviceTime=0;
      else {
        this.serviceTime=Math.max(0,this.serviceTime-dt);
        if(this.serviceTime<1e-6){this.serviceTime=0;this.serviceDone=true;this.refuel();}
      }
    }
    if(this.physics&&!s.onGround&&!s.crashed){
      cameraHint(s.q,{x:s.vx,y:s.vy,z:s.vz},this.physics.out.alpha,this.camHint.heading,this.camHint);
      this.cameraYaw = approachAngle(this.cameraYaw, this.camHint.heading, dt * 2.2);
    }else{
      this.camHint.dist=1;this.camHint.lift=0;this.camHint.weight=0;this.camHint.heading=s.yaw;
      this.cameraYaw = approachAngle(this.cameraYaw, s.yaw, dt * 2.2);
    }
    if(!s.crashed&&!s.onGround)this.trail.push(this.clock,s,{x:s.vx,y:s.vy,z:s.vz},this.physics?.out.alpha??0);
  }

  get stage(): FlightStage {
    if (this.state.crashed) return 'retry';
    if (!this.state.onGround) return 'flying';
    // A runway rollout is complete at the same speed used by serviceEligible.
    const stopSpeed = this.landed && !this.carrier ? 1e-5 : .05;
    if (this.state.speed > stopSpeed) return this.landed ? 'rolling' : 'taxi';
    return this.landed ? 'stopped' : 'parked';
  }
}
