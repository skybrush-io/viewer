/**
 * A-Frame component that implements the logic needed to implement a
 * "drone flock" entity consisting of multiple drones backed by a `Flock`
 * instance.
 */

import {
  createSelectionHandlerThunk,
  type SelectionHandlerThunk,
} from '@skybrush/redux-toolkit';
import AFrame, { type Component, type Entity, type System } from 'aframe';
import watch from 'redux-watch';
import * as THREE from 'three';

import type {
  Color,
  LightProgramPlayer,
  PyroProgram,
  TrajectoryPlayer,
  YawControlPlayer,
} from '@skybrush/show-format';

import { DEFAULT_DRONE_MODEL, DEFAULT_PYRO_DURATION } from '~/constants';
import {
  getElapsedSecondsGetter,
  type TimestampGetter,
} from '~/features/playback/selectors';
import { getSelectedDroneIndices } from '~/features/selection/selectors';
import { setSelectedDroneIndices } from '~/features/selection/slice';
import {
  getColorScheme,
  shouldHighlightSafetyIssues,
} from '~/features/settings/selectors';
import type { ColorScheme } from '~/features/settings/types';
import {
  getLightProgramPlayers,
  getPyroPrograms,
  getTrajectoryPlayers,
  getYawControlPlayers,
} from '~/features/show/selectors';
import { SafetyChecker } from '~/features/three-d/safety-checker';
import { getValidationSettings } from '~/features/validation/selectors';
import type { ValidationSettings } from '~/features/validation/types';
import store, { type RootState } from '~/store';
import { formatDroneIndex } from '~/utils/formatters';
import { SELECTABLE_OBJECT_CLASS } from '~/views/player/constants';

import fontUrl from '~/../assets/fonts/Roboto-msdf.json';
import fontImageUrl from '~/../assets/fonts/Roboto-msdf.png';

import type { ModifierKeysSystem } from './modifier-keys';

const defaultGeometry = Object.freeze({
  primitive: 'sphere',
  radius: 1,
  segmentsHeight: 9,
  segmentsWidth: 18,
});

/**
 * Convenience function to create the props of a flat-shaded material to use
 * with drones.
 */
function createFlatShadedMaterialProps() {
  return {
    color: new THREE.Color('#0088ff'),
    fog: false,
    shader: 'flat',
  };
}

/**
 * Convenience function to create the props of a glowing material to use
 * with drones.
 *
 * Does not work yet; need to investigate why.
 */
function createGlowingMaterialProps() {
  return {
    color: new THREE.Color('#0088ff'),
    falloff: 1.5,
    internalRadius: 5,
    sharpness: 0,
  };
}

/**
 * Convenience function to create an AFrame entity with attributes.
 */
function createEntity(props = {}, children: Entity[] = []) {
  const element = document.createElement('a-entity');

  for (const [name, value] of Object.entries(props)) {
    element.setAttribute(name, value);
  }

  for (const child of children) {
    element.append(child);
  }

  return element;
}

function getDroneFromEntity(entity: Entity): Entity {
  // We assume that the drone is the first child and it is always there
  return entity.childNodes[0] as Entity;
}

function getDroneMeshFromEntity(entity: Entity): THREE.Mesh | undefined {
  return getDroneFromEntity(entity)?.getObject3D('mesh') as THREE.Mesh;
}

function getGlowMeshFromEntity(entity: Entity): THREE.Mesh | undefined {
  // We assume that the glow is the third child
  const glowEntity = entity.childNodes[2] as Entity | undefined;
  return glowEntity?.getObject3D('mesh') as THREE.Mesh;
}

function setEntityColor(entity: Entity, color: THREE.Color) {
  let material: THREE.MeshBasicMaterial | undefined;

  const droneMesh = getDroneMeshFromEntity(entity);
  material = droneMesh?.material as THREE.MeshBasicMaterial | undefined;
  material?.color.copy(color);

  const glowMesh = getGlowMeshFromEntity(entity);
  material = glowMesh?.material as THREE.MeshBasicMaterial | undefined;
  material?.color.copy(color);
}

function getLabelFromEntity(entity: Entity): Entity {
  // We assume that the label is the second child and it is always there
  return entity.childNodes[1] as Entity;
}

function getYawIndicatorFromEntity(entity: Entity): Entity | undefined {
  // We assume that the yaw marker is the first child of the drone
  return getDroneFromEntity(entity)?.childNodes[0] as Entity | undefined;
}

function getPyroEffectFromEntity(entity: Entity): Entity {
  // We assume that the pyro effect is the last child and it is always there
  return [...entity.childNodes].at(-1) as Entity;
}

/**
 * Brightness multiplier of the normal drone colors when the safety issues are
 * highlighted.
 */
const DIMMING_FACTOR_FOR_SAFETY_HIGHLIGHTS = 0.25;

const DEFAULT_LABEL_SCALE = 3;
const DEFAULT_LABEL_OFFSET = DEFAULT_LABEL_SCALE / 2;

export type DroneFlockProps = {
  droneModel: string;
  droneRadius: number;
  labelColor: string;
  scaleLabels: boolean;
  showGlow: boolean;
  showLabels: boolean;
  showYaw: boolean;
  size: number;
};

type UAVEntityOptions = {
  droneModel: string;
  label: string;
  labelColor: string;
  showGlow: boolean;
  showLabel: boolean;
  showYaw: boolean;
};

export type DroneFlockSystem = System & {
  currentTime: number;

  createNewUAVEntity: (options: UAVEntityOptions) => Entity;
  createTrajectoryPlayerForIndex: (index: number) => TrajectoryPlayer;
  rotateEntityLabelTowards: (
    entity: Entity,
    position: THREE.Vector3,
    data: DroneFlockProps
  ) => void;
  resetLabelScaleAndPosition(entity: Entity): void;
  updateEntityColor: (entity: Entity, color: THREE.Color) => void;
  updateEntityPose: (entity: Entity, rotation: THREE.Euler) => void;
  updateEntityPosition: (entity: Entity, position: THREE.Vector3) => void;
  updateEntitySize: (entity: Entity, size: number) => void;
  updateGlowVisibility: (entity: Entity, visible: boolean) => void;
  updateLabelColor: (entity: Entity, color: string) => void;
  updateLabelVisibility: (entity: Entity, visible: boolean) => void;
  updatePyroEffectVisibility: (entity: Entity, visible: boolean) => void;
  updateYawIndicatorVisibility: (entity: Entity, visible: boolean) => void;

  _createGlowEntity: () => Entity;
  _createLabelEntity: (
    label: string,
    visible: boolean,
    labelColor: string
  ) => Entity;
  _createPyroEffectEntity: () => Entity;
  _createTrajectoryPlayerForIndex: (index: number) => TrajectoryPlayer;
  _createYawIndicatorEntity: (showYaw: boolean) => Entity;
  _entityFactories: Record<string, () => Entity> & {
    default: () => Entity;
  };
  _getElapsedSeconds: TimestampGetter;
  _selectionThunk: SelectionHandlerThunk<number, RootState>;
  _vec: THREE.Vector3;
};

export type DroneFlockComponent = Component<
  DroneFlockProps,
  DroneFlockSystem
> & {
  _drones: Array<{
    index: number;
    entity: Entity;
  }>;
  _cameraPosition: THREE.Vector3;
  _color: THREE.Color;
  _colorArray: Color;
  _colorScheme: ColorScheme;
  _highlightSafetyIssues: boolean;
  _positions: Float64Array;
  _safetyChecker: SafetyChecker;
  _velocities: Float64Array;
  _vec: THREE.Vector3;
  _vel: THREE.Vector3;
  _rot: THREE.Euler;
  _trajectoryPlayers: TrajectoryPlayer[];
  _lightProgramPlayers: LightProgramPlayer[];
  _yawControlPlayers: Array<YawControlPlayer | undefined>;
  _pyroPrograms: Array<PyroProgram | undefined>;
};

AFrame.registerSystem('drone-flock', {
  init(this: DroneFlockSystem) {
    const boundGetElapsedSecondsGetter = () =>
      getElapsedSecondsGetter(store.getState());
    store.subscribe(
      watch<TimestampGetter>(boundGetElapsedSecondsGetter)(
        (newGetter: TimestampGetter) => {
          this._getElapsedSeconds = newGetter;
        }
      )
    );

    this._selectionThunk = createSelectionHandlerThunk({
      getSelection: getSelectedDroneIndices,
      setSelection: setSelectedDroneIndices,
    })!;

    this.currentTime = 0;
    this._getElapsedSeconds = boundGetElapsedSecondsGetter();
    this._vec = new THREE.Vector3();

    this._entityFactories = {
      default: () =>
        createEntity({
          geometry: defaultGeometry,
        }),
      flapper: () =>
        createEntity({
          'obj-model': {
            obj: '#flapper-drone',
          },
        }),
      quad: () =>
        createEntity({
          'obj-model': {
            obj: '#quadcopter',
          },
        }),
    };

    this.rotateEntityLabelTowards = this.rotateEntityLabelTowards.bind(this);
  },

  createNewUAVEntity(
    this: DroneFlockSystem,
    {
      droneModel,
      label,
      labelColor,
      showGlow,
      showLabel,
      showYaw,
    }: UAVEntityOptions
  ) {
    const factory =
      this._entityFactories[droneModel] ?? this._entityFactories.default;
    const droneEntity = factory();
    droneEntity.setAttribute('material', createFlatShadedMaterialProps());

    droneEntity.append(this._createYawIndicatorEntity(showYaw));

    const labelEntity = this._createLabelEntity(label, showLabel, labelColor);
    const children: Entity[] = [droneEntity, labelEntity];

    if (showGlow) {
      children.push(this._createGlowEntity());
    }

    // Always add pyro effect entity, visibility will be controlled dynamically
    children.push(this._createPyroEffectEntity());

    return createEntity({ position: '0 0 0' }, children);
  },

  _createGlowEntity() {
    return createEntity({
      geometry: defaultGeometry,
      'glow-material': createGlowingMaterialProps(),
      scale: '3 3 3',
    });
  },

  _createPyroEffectEntity() {
    return this._createPyroEffectEnityWithoutShader();
  },

  _createPyroEffectEnityWithoutShader() {
    // Create a bright orange/red glowing sphere for pyro effects
    // Make it larger and position it to the side/above for better visibility
    return createEntity({
      geometry: {
        primitive: 'sphere',
        radius: 1.5,
        segmentsHeight: 16,
        segmentsWidth: 16,
      },

      material: {
        color: new THREE.Color('#ff3300'),
        shader: 'flat',
        transparent: true,
      },

      scale: '4.0 4.0 4.0',
      position: '0 0.5 0',
      visible: false,
    });
  },

  _creaePyroEffectEntityWithShader() {
    // Create a cone with a custom shader for pyro effects. This looks nicer but
    // causes performance problems for shows with ~800 drones or more (setInterval()
    // calls are starved and the clock in the inspector sidebar does not update itself
    // fast enough).
    return createEntity(
      {
        visible: false,
      },
      [
        createEntity({
          geometry: {
            primitive: 'octahedron',
            radius: 1.25,
          },
          material: {
            shader: 'flat',
            transparent: true,
          },
          animation: {
            property: 'material.color',
            from: '#ff3300',
            to: '#ffcc00',
            dur: 1000,
            dir: 'alternate',
            loop: true,
            easing: 'easeInOutSine',
          },
        }),
        createEntity({
          geometry: {
            primitive: 'cone',
            radiusTop: 1,
            radiusBottom: 0,
            height: 10,
          },
          material: {
            shader: 'pyro-sparks',
            transparent: true,
          },
          position: '0 0 -5',
          rotation: '90 0 0',
        }),
      ]
    );
  },

  _createLabelEntity(label: string, visible: boolean, color = 'white') {
    const labelElement = document.createElement('a-entity');
    labelElement.setAttribute('text', {
      color,
      font: fontUrl,
      fontImage: fontImageUrl,
      value: label,
      align: 'center',
      anchor: 'center',
      baseline: 'bottom',
      wrapCount: 4 /* fit ~4 chars inside the given width */,
      width: 1,
    });

    const labelScale = DEFAULT_LABEL_SCALE;
    const labelOffset = DEFAULT_LABEL_OFFSET;
    labelElement.setAttribute('position', `0 0 ${labelOffset}`);
    labelElement.setAttribute('rotation', '0 -90 -90');
    labelElement.setAttribute(
      'scale',
      `${labelScale} ${labelScale} ${labelScale}`
    );
    labelElement.setAttribute('visible', visible ? 'true' : 'false');

    return labelElement;
  },

  _createYawIndicatorEntity(showYaw = false) {
    const cylinder = createEntity({
      geometry: {
        primitive: 'cylinder',
        radius: 1 / 10,
        height: 1,
      },
      material: {
        color: new THREE.Color('#ff0000'),
        shader: 'flat',
      },
      rotation: '0 0 90',
      position: '1.2 0 0',
    });

    return createEntity(
      {
        visible: showYaw ? 'true' : false,
      },
      [cylinder]
    );
  },

  createTrajectoryPlayerForIndex(
    this: DroneFlockSystem,
    index: number
  ): TrajectoryPlayer {
    return this._createTrajectoryPlayerForIndex(index);
  },

  tick(this: DroneFlockSystem) {
    this.currentTime = this._getElapsedSeconds();
  },

  resetLabelScaleAndPosition(entity: Entity) {
    const label = getLabelFromEntity(entity);
    if (label) {
      const labelScale = DEFAULT_LABEL_SCALE;
      const labelOffset = DEFAULT_LABEL_OFFSET;

      label.object3D.position.set(0, -0.05, labelOffset);
      label.object3D.scale.set(labelScale, labelScale, labelScale);
    }
  },

  rotateEntityLabelTowards(
    this: DroneFlockSystem,
    entity: Entity,
    position: THREE.Vector3,
    data: DroneFlockProps
  ) {
    const { droneRadius, scaleLabels } = data;
    const label = getLabelFromEntity(entity);
    const scalingFactor = 1;

    if (label) {
      if (scaleLabels) {
        entity.object3D.getWorldPosition(this._vec);
        const distance = this._vec.distanceTo(position);
        const scale = (distance * scalingFactor) / (20 * droneRadius);
        label.object3D.scale.set(scale, scale, scale);
        label.object3D.position.z = scalingFactor + scale * (droneRadius / 8);
      }

      label.object3D.lookAt(position);
    }
  },

  updateEntityPose(entity: Entity, rotation: THREE.Euler) {
    const drone = getDroneFromEntity(entity);
    if (drone) {
      /* Angle has to be inverted because Skybrush yaw angles increase in
       * clockwise order */
      drone.object3D.rotation.z = -rotation.z;
    }
  },

  updateEntityColor(entity: Entity, color: THREE.Color) {
    setEntityColor(entity, color);
  },

  updateEntityPosition(entity: Entity, position: THREE.Vector3) {
    entity.object3D.position.copy(position);
  },

  updateEntitySize(entity: Entity, size: number) {
    entity.object3D.scale.set(size, size, size);
  },

  updateGlowVisibility(entity: Entity, visible: boolean) {
    const glowMesh = getGlowMeshFromEntity(entity);
    if (glowMesh) {
      glowMesh.visible = visible;
    }
  },

  updateLabelColor(entity: Entity, color: string) {
    const label = getLabelFromEntity(entity);
    if (label) {
      label.setAttribute('text', 'color', color);
    }
  },

  updateLabelVisibility(entity: Entity, visible: boolean) {
    const label = getLabelFromEntity(entity);
    if (label) {
      label.object3D.visible = visible;
    }
  },

  updateYawIndicatorVisibility(entity: Entity, visible: boolean) {
    const yaw = getYawIndicatorFromEntity(entity);
    if (yaw) {
      yaw.object3D.visible = visible;
    }
  },

  updatePyroEffectVisibility(entity: Entity, visible: boolean) {
    const pyroEffect = getPyroEffectFromEntity(entity);
    if (pyroEffect) {
      pyroEffect.object3D.visible = visible;
    }
  },
});

AFrame.registerComponent('drone-flock', {
  schema: {
    droneModel: { default: DEFAULT_DRONE_MODEL },
    droneRadius: { default: 1 },
    labelColor: { default: 'white' },
    scaleLabels: { default: false },
    showGlow: { default: true },
    showLabels: { default: false },
    showYaw: { default: false },
    size: { default: 0 },
  },

  init(this: DroneFlockComponent) {
    this._drones = [];

    this._cameraPosition = new THREE.Vector3();
    this._color = new THREE.Color();
    this._colorArray = [0, 0, 0];
    this._vec = new THREE.Vector3();
    this._vel = new THREE.Vector3();
    this._rot = new THREE.Euler();

    this._positions = new Float64Array(0);
    this._velocities = new Float64Array(0);

    const boundGetColorScheme = () => getColorScheme(store.getState());
    store.subscribe(
      watch<ColorScheme>(boundGetColorScheme)((colorScheme) => {
        this._colorScheme = colorScheme;
      })
    );

    const boundShouldHighlightSafetyIssues = () =>
      shouldHighlightSafetyIssues(store.getState());
    store.subscribe(
      watch<boolean>(boundShouldHighlightSafetyIssues)((value) => {
        this._highlightSafetyIssues = value;
      })
    );

    const boundGetValidationSettings = () =>
      getValidationSettings(store.getState());
    store.subscribe(
      watch<ValidationSettings>(boundGetValidationSettings)(
        (validationSettings) => {
          this._safetyChecker.settings = validationSettings;
        }
      )
    );

    const boundGetTrajectoryPlayers = () =>
      getTrajectoryPlayers(store.getState());
    store.subscribe(
      watch<TrajectoryPlayer[]>(boundGetTrajectoryPlayers)(
        (trajectoryPlayers) => {
          this._trajectoryPlayers = trajectoryPlayers;
        }
      )
    );

    const boundGetLightProgramPlayers = () =>
      getLightProgramPlayers(store.getState());
    store.subscribe(
      watch<LightProgramPlayer[]>(boundGetLightProgramPlayers)(
        (lightProgramPlayers) => {
          this._lightProgramPlayers = lightProgramPlayers;
        }
      )
    );

    const boundGetYawControlPlayers = () =>
      getYawControlPlayers(store.getState());
    store.subscribe(
      watch<Array<YawControlPlayer | undefined>>(boundGetYawControlPlayers)(
        (yawControlPlayers) => {
          this._yawControlPlayers = yawControlPlayers;
        }
      )
    );

    const boundGetPyroPrograms = () => getPyroPrograms(store.getState());
    store.subscribe(
      watch<Array<PyroProgram | undefined>>(boundGetPyroPrograms)(
        (pyroPrograms) => {
          this._pyroPrograms = pyroPrograms;
        }
      )
    );

    this._colorScheme = boundGetColorScheme();
    this._highlightSafetyIssues = boundShouldHighlightSafetyIssues();
    this._safetyChecker = new SafetyChecker(boundGetValidationSettings());
    this._lightProgramPlayers = boundGetLightProgramPlayers();
    this._trajectoryPlayers = boundGetTrajectoryPlayers();
    this._yawControlPlayers = boundGetYawControlPlayers();
    this._pyroPrograms = boundGetPyroPrograms();
  },

  remove() {
    /* intentionally left empty */
  },

  tick(this: DroneFlockComponent) {
    const {
      currentTime,
      rotateEntityLabelTowards,
      updateEntityColor,
      updateEntityPosition,
      updateEntityPose,
      updatePyroEffectVisibility,
    } = this.system!;
    const vec = this._vec;
    const vel = this._vel;
    const rot = this._rot;
    const color = this._color;
    const colorArray = this._colorArray;
    const camera = this.el.sceneEl!.camera;
    const showLabels = this.data.showLabels;
    const colorScheme = this._colorScheme;
    const highlightSafetyIssues = this._highlightSafetyIssues;

    this._cameraPosition.setFromMatrixPosition(camera.matrixWorld);

    // Evaluate the positions of all the drones first. The safety checker needs
    // all of them before any drone can be colored.
    const numDrones = this._drones.length;
    if (this._positions.length < 3 * numDrones) {
      this._positions = new Float64Array(3 * numDrones);
      this._velocities = new Float64Array(3 * numDrones);
    }

    const positions = this._positions;
    const velocities = this._velocities;

    for (const { index } of this._drones) {
      const trajectoryPlayer = this._trajectoryPlayers[index];
      if (trajectoryPlayer) {
        trajectoryPlayer.getPositionAt(currentTime, vec);
        if (highlightSafetyIssues) {
          trajectoryPlayer.getVelocityAt(currentTime, vel);
        }
      } else {
        vec.setScalar(0);
        vel.setScalar(0);
      }

      vec.toArray(positions, 3 * index);
      if (highlightSafetyIssues) {
        vel.toArray(velocities, 3 * index);
      }
    }

    for (const item of this._drones) {
      const { entity, index } = item;

      const lightProgramPlayer = this._lightProgramPlayers[index];
      const yawControlPlayer = this._yawControlPlayers[index];
      const pyroProgram = this._pyroPrograms[index];

      vec.fromArray(positions, 3 * index);

      if (yawControlPlayer) {
        yawControlPlayer.getYawAt(currentTime, rot);
      } else {
        rot.set(0, 0, 0);
      }

      if (colorScheme === 'white') {
        color.setScalar(1);
      } else if (lightProgramPlayer) {
        lightProgramPlayer.evaluateColorAt(currentTime, colorArray);
        color.fromArray(colorArray);
      } else {
        color.setScalar(0.5);
      }

      if (highlightSafetyIssues) {
        // Dim the normal colors to make the safety highlights stand out
        color.multiplyScalar(DIMMING_FACTOR_FOR_SAFETY_HIGHLIGHTS);
      }

      // Check if there's an active pyro event at the current time.
      const hasActivePyro =
        pyroProgram !== undefined &&
        pyroProgram.events.some(([eventTime, _, payloadId]) => {
          // NOTE: `payload` might actually be `undefined`, the keys of the
          //       `payloads` object are not validated when loading the show!
          const payload: PyroProgram['payloads'][string] | undefined =
            pyroProgram.payloads[payloadId];

          const eventDuration =
            typeof payload?.duration === 'number' && payload.duration > 0
              ? payload.duration
              : DEFAULT_PYRO_DURATION;

          return (
            currentTime >= eventTime && currentTime <= eventTime + eventDuration
          );
        });

      updateEntityPosition(entity, vec);
      updateEntityColor(entity, color);
      updateEntityPose(entity, rot);
      updatePyroEffectVisibility(entity, hasActivePyro);

      if (showLabels) {
        rotateEntityLabelTowards(entity, this._cameraPosition, this.data);
      }
    }

    if (highlightSafetyIssues) {
      const overrides = this._safetyChecker.getColorOverrides(
        positions,
        velocities,
        numDrones
      );

      // The drone with index i is always at position i in this._drones
      for (const [index, overrideColor] of overrides) {
        const drone = this._drones[index];
        if (drone) {
          updateEntityColor(drone.entity, color.fromArray(overrideColor));
        }
      }
    }
  },

  update(this: DroneFlockComponent, oldData: DroneFlockProps) {
    const oldDroneModel = oldData.droneModel ?? 'sphere';
    const oldDroneRadius = oldData.droneRadius ?? 0;
    const oldShowGlow = Boolean(oldData.showGlow ?? true);
    const oldShowLabels = Boolean(oldData.showLabels);
    const oldShowYaw = Boolean(oldData.showYaw ?? false); // or no default?
    const oldScaleLabels = Boolean(oldData.scaleLabels);
    const oldLabelColor = oldData.labelColor ?? '#888';
    const {
      droneModel,
      droneRadius,
      labelColor,
      scaleLabels,
      showGlow,
      showLabels,
      showYaw,
      size,
    } = this.data;
    let oldSize = oldData.size ?? 0;
    let forceDroneSizeUpdate = false;

    if (oldDroneModel !== droneModel) {
      // Remove all existing entities as we need to re-create all of them
      // from scratch
      while (this._drones.length > 0) {
        const { entity } = this._drones.pop()!;
        entity.remove();
      }

      oldSize = 0;
    }

    if (size > oldSize) {
      // Add new drones
      for (let i = oldSize; i < size; i++) {
        const entity = this.system!.createNewUAVEntity({
          droneModel,
          label: formatDroneIndex(i),
          labelColor,
          showGlow,
          showLabel: showLabels,
          showYaw,
        });
        this.el.append(entity);

        const droneEntity = getDroneFromEntity(entity);
        droneEntity.className = SELECTABLE_OBJECT_CLASS;
        droneEntity.addEventListener('click', (event: Event) => {
          const modifierKeys: ModifierKeysSystem = this.el.sceneEl!.systems[
            'modifier-keys'
          ] as ModifierKeysSystem;
          modifierKeys.updateSyntheticEvent(event);
          store.dispatch(this.system!._selectionThunk(i, event));
          event.stopPropagation();
        });

        this._drones.push({ index: i, entity });
      }

      forceDroneSizeUpdate = true;
    } else {
      // Remove unneeded drones
      for (let i = size; i < oldSize; i++) {
        const { entity } = this._drones.pop()!;
        entity.remove();
      }
    }

    const { system } = this;

    if (!system) {
      // should not happen -- maybe at destruction?
      console.warn('DroneFlockComponent.update: system is undefined');
      return;
    }

    if (oldDroneRadius !== droneRadius || forceDroneSizeUpdate) {
      // Update drone sizes
      for (const item of this._drones) {
        const { entity } = item;
        system.updateEntitySize(entity, droneRadius);
      }
    }

    if (oldLabelColor !== labelColor) {
      // Update label color
      for (const item of this._drones) {
        const { entity } = item;
        system.updateLabelColor(entity, labelColor);
      }
    }

    if (oldShowGlow !== showGlow) {
      // Update glow visibility
      for (const item of this._drones) {
        const { entity } = item;
        system.updateGlowVisibility(entity, showGlow);
      }
    }

    if (oldShowLabels !== showLabels) {
      // Update label visibility
      for (const item of this._drones) {
        const { entity } = item;
        system.updateLabelVisibility(entity, showLabels);
      }
    }

    if (oldShowYaw !== showYaw) {
      // Update yaw visibility
      for (const item of this._drones) {
        const { entity } = item;
        system.updateYawIndicatorVisibility(entity, showYaw);
      }
    }

    if (oldScaleLabels !== scaleLabels && !scaleLabels) {
      // Reset the scale and position of each label
      for (const item of this._drones) {
        const { entity } = item;
        system.resetLabelScaleAndPosition(entity);
      }
    }
  },
});
