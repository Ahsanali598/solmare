import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { ACESFilmicToneMapping, PMREMGenerator, type Group } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { arcade, canopy, cypress, mottled, paving, roofBase, tiledRoof } from './villaParts';

type Triple = [number, number, number];

declare global {
  interface Window { renderVilla?: (angle: number) => string }
}

/** The villa in 3D. `npm run render:villa` photographs it, and the app shows those pictures. */
export default function VillaModel() {
  return (
    <Canvas
      frameloop="demand" dpr={2} shadows="percentage"
      camera={{ position: [0.35, 11.2, 26.5], fov: 28 }}
      gl={{ antialias: true, alpha: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.86 }}
      onCreated={({ camera }) => camera.lookAt(0.35, 1.2, 0)}
    >
      <SoftLight />
      <Turntable><Villa /></Turntable>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.62} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <shadowMaterial transparent opacity={0.28} color="#4a341c" />
      </mesh>
    </Canvas>
  );
}

/** Late-afternoon sun, with gentle reflected light from a neutral studio. */
function SoftLight() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const studio = generator.fromScene(new RoomEnvironment(), 0.05);
    scene.environment = studio.texture;
    scene.environmentIntensity = 0.3;
    return () => { scene.environment = null; studio.dispose(); generator.dispose(); };
  }, [gl, scene]);
  return (
    <>
      <hemisphereLight args={['#fff4e0', '#b08a63', 0.5]} />
      <directionalLight position={[-4.2, 10, 6.5]} intensity={3.3} color="#ffe2b8" castShadow
        shadow-mapSize={[2048, 2048]} shadow-radius={5} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={8} shadow-camera-bottom={-8} />
    </>
  );
}

/** Lets the render script turn the model and take one finished picture per angle. */
function Turntable({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null);
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    window.renderVilla = (angle) => {
      group.current!.rotation.y = angle;
      gl.render(scene, camera);
      // Drawn at double size and scaled down, which gives smooth edges.
      const picture = document.createElement('canvas');
      picture.width = 1200;
      picture.height = 960;
      const ctx = picture.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(gl.domElement, 0, 0, 1200, 960);
      return picture.toDataURL('image/webp', 0.84);
    };
  }, [gl, scene, camera]);
  return <group ref={group}>{children}</group>;
}

function Villa() {
  const plaster = useMemo(() => mottled('#eddcc0', 0.022, 1), []);
  const stone = useMemo(() => mottled('#d6c29f', 0.05, 1), []);
  const terrace = useMemo(paving, []);
  const plinth = useMemo(() => new RoundedBoxGeometry(12, 0.6, 8.6, 5, 0.12), []);
  const loggia = useMemo(() => arcade(4, 2, 3, 0.28), []);

  return (
    <group>
      <mesh geometry={plinth} position-y={-0.32} castShadow receiveShadow>
        <meshStandardMaterial map={stone} roughness={0.9} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.008} receiveShadow>
        <planeGeometry args={[11.5, 8.1]} />
        <meshStandardMaterial map={terrace} roughness={0.92} />
      </mesh>

      {/* Main house */}
      <Block size={[4.8, 3.3, 3.4]} at={[-2.2, 1.65, -1.7]} map={plaster} />
      <Block size={[4.95, 0.14, 3.55]} at={[-2.2, 3.33, -1.7]} map={stone} />
      <Roof size={[5.4, 4, 1.15]} at={[-2.2, 3.4, -1.7]} />
      <Block size={[0.55, 1.25, 0.55]} at={[-3.5, 4.3, -2.2]} map={plaster} />
      <Block size={[0.7, 0.12, 0.7]} at={[-3.5, 4.95, -2.2]} map={stone} />
      {[-3.6, -2.2, -0.8].map((x) => <Window key={x} at={[x, 2.45, 0]} size={[0.56, 0.95]} />)}
      {[-3.6, -0.8].map((x) => <Window key={x} at={[x, 0.95, 0]} size={[0.6, 1.1]} />)}
      <Door at={[-2.2, 0, 0]} />

      {/* Garden wing behind an arcade */}
      <Block size={[4, 2, 2.1]} at={[2.2, 1, -2.35]} map={plaster} />
      <mesh geometry={loggia} position={[2.2, 0, -0.28]} castShadow receiveShadow>
        <meshStandardMaterial map={plaster} roughness={0.95} />
      </mesh>
      <Block size={[0.28, 2, 1.1]} at={[4.06, 1, -0.8]} map={plaster} />
      <Block size={[4.12, 0.12, 3.5]} at={[2.24, 2.04, -1.72]} map={stone} />
      <Roof size={[4.5, 3.8, 0.85]} at={[2.3, 2.1, -1.72]} />
      {[0.87, 2.2, 3.53].map((x) => <Window key={x} at={[x, 0.95, -1.3]} size={[0.5, 1.1]} shutters={false} />)}

      <Pool />
      <Lounger at={[4.7, 0, 1.4]} />
      <Lounger at={[4.7, 0, 2.5]} />

      <Cypress at={[-5.15, 0, -2.9]} height={4.6} seed={1} />
      <Cypress at={[-5.2, 0, -1.55]} height={3.9} seed={5} />
      <Cypress at={[5.05, 0, -3.2]} height={4.2} seed={9} />
      <Cypress at={[5.2, 0, -1.9]} height={3.3} seed={3} />
      <Olive at={[-4.4, 0, 2.4]} />
      <Pot at={[-3.05, 0, 0.5]} /><Pot at={[-1.35, 0, 0.5]} />
      <Pot at={[0.35, 0, 0.45]} small /><Pot at={[4.15, 0, 0.45]} small />
    </group>
  );
}

function Block({ size, at, map }: { size: Triple; at: Triple; map: ReturnType<typeof mottled> }) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial map={map} roughness={0.95} />
    </mesh>
  );
}

function Roof({ size: [width, depth, height], at }: { size: Triple; at: Triple }) {
  const tiles = useMemo(() => tiledRoof(width, depth, height), [width, depth, height]);
  const base = useMemo(() => roofBase(width, depth, height), [width, depth, height]);
  return (
    <group position={at}>
      <mesh geometry={base} castShadow><meshStandardMaterial color="#8a4a31" roughness={1} /></mesh>
      <mesh position-y={-0.03} castShadow><boxGeometry args={[width, 0.07, depth]} /><meshStandardMaterial color="#8b6a4a" roughness={0.9} /></mesh>
      <primitive object={tiles} />
    </group>
  );
}

function Window({ at, size: [w, h], shutters = true }: { at: Triple; size: [number, number]; shutters?: boolean }) {
  return (
    <group position={at}>
      <mesh position-z={0.005}><boxGeometry args={[w + 0.12, h + 0.12, 0.05]} /><meshStandardMaterial color="#d8c7a9" roughness={0.9} /></mesh>
      <mesh position-z={0.02}><boxGeometry args={[w, h, 0.04]} /><meshPhysicalMaterial color="#2b3a3a" roughness={0.12} clearcoat={1} /></mesh>
      <mesh position-z={0.045}><boxGeometry args={[0.035, h, 0.02]} /><meshStandardMaterial color="#efe6d4" /></mesh>
      <mesh position-z={0.045}><boxGeometry args={[w, 0.03, 0.02]} /><meshStandardMaterial color="#efe6d4" /></mesh>
      <mesh position={[0, -h / 2 - 0.09, 0.07]} castShadow><boxGeometry args={[w + 0.24, 0.06, 0.17]} /><meshStandardMaterial color="#d0be9e" roughness={0.9} /></mesh>
      {shutters && [-1, 1].map((side) => (
        <group key={side} position={[side * (w * 0.75 + 0.07), 0, 0.05]}>
          <mesh castShadow><boxGeometry args={[w * 0.5, h + 0.06, 0.045]} /><meshStandardMaterial color="#4f6d64" roughness={0.75} /></mesh>
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={i} position={[0, (i / 8 - 0.5) * (h - 0.14), 0.026]} rotation-x={0.5}>
              <boxGeometry args={[w * 0.4, 0.05, 0.014]} /><meshStandardMaterial color="#5d7d73" roughness={0.75} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function Door({ at }: { at: Triple }) {
  const surround = useMemo(() => arcade(1.15, 1.85, 1, 0.1), []);
  return (
    <group position={at}>
      <mesh geometry={surround} castShadow><meshStandardMaterial color="#d8c7a9" roughness={0.9} /></mesh>
      <mesh position={[0, 0.75, 0.02]}><boxGeometry args={[0.9, 1.5, 0.05]} /><meshStandardMaterial color="#6d4527" roughness={0.6} /></mesh>
      <mesh position={[0, 0.7, 0.05]}><boxGeometry args={[0.02, 1.4, 0.02]} /><meshStandardMaterial color="#472b16" /></mesh>
      <mesh position={[0.07, 0.72, 0.07]}><sphereGeometry args={[0.028, 12, 12]} /><meshStandardMaterial color="#b8955a" metalness={0.9} roughness={0.3} /></mesh>
      <mesh position={[0, 0.045, 0.28]} castShadow receiveShadow><boxGeometry args={[1.5, 0.09, 0.55]} /><meshStandardMaterial color="#d8c7a9" roughness={0.9} /></mesh>
    </group>
  );
}

function Pool() {
  const [w, d, rim] = [4.9, 1.9, 0.2];
  return (
    <group position={[1.6, 0, 2.3]}>
      {([[0, d / 2, w, rim], [0, -d / 2, w, rim], [-w / 2 + rim / 2, 0, rim, d], [w / 2 - rim / 2, 0, rim, d]] as const).map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x, 0.055, z]} castShadow receiveShadow>
          <boxGeometry args={[sx, 0.11, sz]} /><meshStandardMaterial color="#eadcc2" roughness={0.8} />
        </mesh>
      ))}
      <mesh rotation-x={-Math.PI / 2} position-y={0.05} receiveShadow>
        <planeGeometry args={[w - rim, d]} />
        <meshPhysicalMaterial color="#1d7f83" roughness={0.16} clearcoat={0.6} clearcoatRoughness={0.08} envMapIntensity={0.9} />
      </mesh>
    </group>
  );
}

function Lounger({ at }: { at: Triple }) {
  return (
    <group position={at} rotation-y={-Math.PI / 2}>
      <mesh position={[0, 0.2, 0.15]} castShadow><boxGeometry args={[0.48, 0.09, 0.85]} /><meshStandardMaterial color="#f4ecdf" roughness={1} /></mesh>
      <mesh position={[0, 0.36, -0.42]} rotation-x={0.75} castShadow><boxGeometry args={[0.48, 0.09, 0.5]} /><meshStandardMaterial color="#f4ecdf" roughness={1} /></mesh>
      <mesh position={[0, 0.11, 0]} castShadow><boxGeometry args={[0.52, 0.06, 1.2]} /><meshStandardMaterial color="#8d6640" roughness={0.7} /></mesh>
    </group>
  );
}

function Cypress({ at, height, seed }: { at: Triple; height: number; seed: number }) {
  const tree = useMemo(() => cypress(height, seed), [height, seed]);
  return (
    <group position={at}>
      <mesh geometry={tree} position-y={0.22} castShadow receiveShadow><meshStandardMaterial color="#4d6239" vertexColors roughness={1} /></mesh>
      <mesh position-y={0.15}><cylinderGeometry args={[0.07, 0.09, 0.32, 10]} /><meshStandardMaterial color="#6a4f35" roughness={1} /></mesh>
    </group>
  );
}

const oliveLeaves: { at: Triple; radius: number }[] = [
  { at: [0, 1.55, 0], radius: 0.46 }, { at: [0.5, 1.42, 0.12], radius: 0.33 }, { at: [-0.5, 1.4, -0.05], radius: 0.36 },
  { at: [0.16, 1.32, 0.46], radius: 0.32 }, { at: [-0.12, 1.9, -0.08], radius: 0.32 }, { at: [0.36, 1.78, -0.14], radius: 0.3 },
  { at: [-0.38, 1.72, 0.26], radius: 0.28 }, { at: [0.72, 1.22, -0.16], radius: 0.24 }, { at: [-0.74, 1.18, 0.14], radius: 0.25 },
  { at: [-0.2, 1.22, -0.42], radius: 0.3 },
];

function Olive({ at }: { at: Triple }) {
  const leaves = useMemo(() => oliveLeaves.map((leaf, i) => canopy(leaf.radius, i + 2)), []);
  return (
    <group position={at}>
      <mesh position={[0.02, 0.5, 0]} rotation-z={0.1} castShadow><cylinderGeometry args={[0.07, 0.13, 1.1, 10]} /><meshStandardMaterial color="#7b6650" roughness={1} /></mesh>
      {leaves.map((geometry, i) => (
        <mesh key={i} geometry={geometry} position={oliveLeaves[i].at} castShadow receiveShadow><meshStandardMaterial color="#8b9a6b" vertexColors roughness={1} /></mesh>
      ))}
    </group>
  );
}

function Pot({ at, small = false }: { at: Triple; small?: boolean }) {
  const shrub = useMemo(() => canopy(0.24, small ? 4 : 8), [small]);
  return (
    <group position={at} scale={small ? 0.8 : 1}>
      <mesh position-y={0.17} castShadow receiveShadow><cylinderGeometry args={[0.18, 0.12, 0.34, 20]} /><meshStandardMaterial color="#bd6a47" roughness={0.9} /></mesh>
      <mesh position-y={0.34} castShadow><cylinderGeometry args={[0.2, 0.2, 0.05, 20]} /><meshStandardMaterial color="#c4744f" roughness={0.9} /></mesh>
      <mesh geometry={shrub} position-y={0.55} castShadow><meshStandardMaterial color="#66793f" vertexColors roughness={1} /></mesh>
    </group>
  );
}
