import React, { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Line } from '@react-three/drei';
import { createNoise2D } from 'simplex-noise';

// ─── 설정값 ──────────────────────────────────────────────
const GRID_SEGMENTS = 63;      // 지형 정점 개수 한 변 (63+1 = 64)
const GRID_EXTENT = 40;        // 지형 한 변 길이 (씬 유닛)
const REVEAL_RADIUS = 6;       // 로봇 경로 주변 몇 유닛까지 밝혀지는지
const HEIGHT_SCALE = 1.8;      // 지형 굴곡 높이

// 로봇 좌표(mm) → 씬 유닛 변환. 로봇 이동 범위에 맞게 이 값만 조정하면 됨.
const MM_TO_UNIT = 0.01;

// ─── 절차적 지형 (고정 시드 - 매번 같은 굴곡) ───────────────
function useTerrainGeometry() {
  return useMemo(() => {
    const noise2D = createNoise2D(() => 0.42); // 고정 시드
    const geo = new THREE.PlaneGeometry(
      GRID_EXTENT, GRID_EXTENT, GRID_SEGMENTS, GRID_SEGMENTS
    );
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = noise2D(x * 0.07, z * 0.07) * HEIGHT_SCALE;
      pos.setY(i, h);
    }
    geo.computeVertexNormals();

    // 정점 색상 - 처음엔 전부 미탐색
    const colors = new Float32Array(pos.count * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    return geo;
  }, []);
}

// ─── 지형 메쉬: 로봇 경로에 따라 색상(밝기)이 갱신됨 ─────────
function Terrain({ scenePathPoints, accentColor, unexploredColor }) {
  const geometry = useTerrainGeometry();

  useEffect(() => {
    const pos = geometry.attributes.position;
    const color = geometry.attributes.color;
    const accent = new THREE.Color(accentColor);
    const dark = new THREE.Color(unexploredColor);

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);

      let minDist = Infinity;
      for (const p of scenePathPoints) {
        const dx = vx - p.x;
        const dz = vz - p.z;
        const d = Math.sqrt(dx * dx + dz * dz);
        if (d < minDist) minDist = d;
        if (minDist === 0) break;
      }

      const t = Math.max(0, 1 - minDist / REVEAL_RADIUS); // 0=미탐색, 1=로봇 바로 근처
      const c = dark.clone().lerp(accent, t);
      color.setXYZ(i, c.r, c.g, c.b);
    }
    color.needsUpdate = true;
  }, [scenePathPoints, geometry, accentColor, unexploredColor]);

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial
        vertexColors
        wireframe
        roughness={0.9}
        metalness={0.1}
        transparent
        opacity={0.9}
      />
    </mesh>
  );
}

// ─── 로봇 마커 (방향 표시 포함) ──────────────────────────────
function RobotMarker({ x, z, headingRad, color }) {
  return (
    <group position={[x, 0.6, z]} rotation={[0, headingRad, 0]}>
      <mesh>
        <coneGeometry args={[0.35, 1, 4]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.7} />
      </mesh>
      {/* 바닥에 은은한 원형 표시 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.55, 0]}>
        <ringGeometry args={[0.5, 0.65, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.5} />
      </mesh>
    </group>
  );
}

/**
 * TerrainScan3D
 *
 * props:
 *  - pathPointsMM: [{ x, y }, ...]   로봇 오도메트리 누적 좌표 (mm)
 *  - headingDeg: number               로봇 현재 방향 (도)
 *  - accentColor: string              포인트 컬러 (탐색된 지형 + 로봇 마커 + 경로선)
 *  - bgColor: string                  Canvas 배경색 (테마에 맞춰 조정)
 *  - unexploredColor: string          미탐색 지형 색 (테마에 맞춰 조정)
 */
export default function TerrainScan3D({
  pathPointsMM = [],
  headingDeg = 0,
  accentColor = '#00d7cc',
  bgColor = '#0B0B0D',
  unexploredColor = '#1a2024',
}) {
  const scenePathPoints = useMemo(
    () => pathPointsMM.map(p => ({ x: p.x * MM_TO_UNIT, z: -p.y * MM_TO_UNIT })),
    [pathPointsMM]
  );

  const current = scenePathPoints[scenePathPoints.length - 1] || { x: 0, z: 0 };
  const headingRad = (headingDeg * Math.PI) / 180;

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <Canvas camera={{ position: [16, 14, 16], fov: 45 }} style={{ background: bgColor }}>
        <ambientLight intensity={0.35} />
        <pointLight position={[10, 15, 10]} intensity={0.7} color={accentColor} />

        <Terrain
          scenePathPoints={scenePathPoints}
          accentColor={accentColor}
          unexploredColor={unexploredColor}
        />

        {scenePathPoints.length > 1 && (
          <Line
            points={scenePathPoints.map(p => [p.x, 0.4, p.z])}
            color={accentColor}
            lineWidth={2}
          />
        )}

        {scenePathPoints.length > 0 && (
          <RobotMarker x={current.x} z={current.z} headingRad={headingRad} color={accentColor} />
        )}

        <OrbitControls
          enablePan={false}
          minDistance={2}
          maxDistance={100}
          minPolarAngle={Math.PI / 6}
          maxPolarAngle={Math.PI / 2.3}
        />
      </Canvas>

      {/* 실측 데이터가 아님을 명시 - 오퍼레이터 오인 방지 */}
      <div
        style={{
          position: 'absolute',
          bottom: 10,
          left: 10,
          fontFamily: "'IBM Plex Mono', monospace",
          fontSize: 9,
          letterSpacing: 1,
          color: accentColor,
          background: 'rgba(0,0,0,0.55)',
          padding: '3px 8px',
          pointerEvents: 'none',
        }}
      >
        ESTIMATED TERRAIN · NOT ACTUAL STRUCTURE
      </div>
    </div>
  );
}