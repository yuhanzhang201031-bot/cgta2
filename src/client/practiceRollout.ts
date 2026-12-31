import type { FlightPracticeState } from './flightPracticeState';
import type { VModel } from './render/models';
import type { Lang } from './i18n';
import type { Mesh, Object3D, Quaternion } from 'three';

const labels = {
  'zh-CN': { idle: '收油至零', wheels: '近看轮位' },
  en: { idle: 'Set idle', wheels: 'View wheels' },
  ja: { idle: '出力をゼロに', wheels: '車輪を見る' }
};

// The strip mesh in Environment3D.buildRunways is drawn above the terrain.
const paintLift = 0.12;

function actionFor(clock: FlightPracticeState) {
  if (clock.carrier || !clock.landed || !clock.state.onGround || clock.state.crashed ||
      clock.gearFailed || !clock.state.gear || clock.roughSnow) return null;
  if (clock.throttle >= .05) return 'idle';
  if (clock.serviceEligible && !clock.inspectView && !clock.serviceTime) return 'wheels';
  return null;
}

export function rolloutSpeed(clock: FlightPracticeState) {
  const rounded = Math.round(clock.state.speed * 3.6);
  return !clock.carrier && clock.stage === 'rolling' && rounded === 0 ? '<1' : rounded;
}

// Sample the deployed artwork only when a parked GLB is inspected. Exclude
// doors, placeholders and hidden rigs. Only a rig marked fixed in glbJets
// uses the shell itself as wheel artwork.
function wheelBottom(model: VModel, fixedWheels: boolean): number | undefined {
  const root = model.root;
  root.updateWorldMatrix(true, true);
  const point = root.position.clone();
  let bottom = Infinity;
  let pending = false;
  function measure(object: Object3D) {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.getAttribute('position');
    if (!positions || positions.count <= 3) {
      pending = true;
      return;
    }
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      bottom = Math.min(bottom, point.y);
    }
  }
  root.traverseVisible(object => {
    const leg = object.userData.part?.kind === 'gleg' || object.userData.role === 'gleg';
    if (fixedWheels ? object.name === 'fixed' : leg) {
      for (const child of object.children) {
        if (child.visible) measure(child);
      }
    }
  });
  if (pending || !Number.isFinite(bottom)) return undefined;
  return bottom - root.position.y;
}

export class PracticeRollout {
  private button = document.createElement('button');
  private current: 'idle' | 'wheels' | null = null;
  private cached?: { rootId: string; rotation: Quaternion; bottom: number };

  constructor(panel: HTMLElement, getClock: () => FlightPracticeState) {
    const button = this.button;
    button.type = 'button';
    button.className = 'fp-service fp-rollout';
    button.hidden = true;
    button.onclick = () => {
      // A retry or aircraft change can occur between paint and click.
      const clock = getClock();
      if (button.hidden || !this.current || actionFor(clock) !== this.current) return;
      if (this.current === 'idle') {
        clock.input.actions.push('spd0');
      } else {
        clock.toggleInspection();
        clock.lookYaw = 1.334;
        clock.lookPitch = -.043;
      }
      button.hidden = true;
    };
    panel.append(button);
  }

  update(clock: FlightPracticeState, lang: Lang, setupOpen: boolean) {
    if (!clock.inspectView) this.cached = undefined;
    const action = setupOpen ? null : actionFor(clock);
    this.current = action;
    const button = this.button;
    const hidden = action === null;
    if (button.hidden !== hidden) button.hidden = hidden;
    if (action && button.textContent !== labels[lang][action]) button.textContent = labels[lang][action];
  }

  inspect(clock: FlightPracticeState, model: VModel, fixedWheels: boolean) {
    if (!clock.inspectView || !clock.serviceEligible || clock.roughSnow || model.anim.gearT < 1) {
      this.cached = undefined;
      return;
    }
    const root = model.root;
    if (this.cached?.rootId !== root.uuid || !this.cached.rotation.equals(root.quaternion)) {
      const bottom = wheelBottom(model, fixedWheels);
      if (bottom === undefined) return;
      this.cached = {rootId: root.uuid, rotation: root.quaternion.clone(), bottom};
    }
    // FlightPractice restores root from the unmodified state at every frame.
    root.position.y = clock.field.y + paintLift - this.cached.bottom;
  }
}
