import React, { useEffect, useRef, useState } from 'react';
import {
  Canvas,
  useFrame,
  useThree,
} from '@react-three/fiber';
import {
  OrbitControls,
  Grid,
  Line,
  Text,
  useTexture,
} from '@react-three/drei';
import * as THREE from 'three';
import SockJS from 'sockjs-client';
import { Client } from '@stomp/stompjs';

import robotImage from '../assets/image.png';
import { BACKEND_URL } from '../config';

const getStorageKey = (robotId) =>
  `ares_robot_3d_${String(robotId || '').trim()}`;

const getPathStorageKey = (robotId) =>
  `${getStorageKey(robotId)}_path`;

const getOriginStorageKey = (robotId) =>
  `${getStorageKey(robotId)}_origin`;

function loadSavedPath(robotId) {
  if (!robotId) {
    return [];
  }

  try {
    const saved = sessionStorage.getItem(
      getPathStorageKey(robotId)
    );

    if (!saved) {
      return [];
    }

    const parsed = JSON.parse(saved);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(
      (point) =>
        Array.isArray(point) &&
        point.length >= 3 &&
        point.every(
          (value) => Number.isFinite(Number(value))
        )
    );
  } catch (error) {
    console.error(
      '[Robot3DView] 저장된 경로 복원 실패:',
      error
    );

    return [];
  }
}


function loadSavedOrigin(robotId) {
  if (!robotId) {
    return null;
  }

  try {
    const saved = sessionStorage.getItem(
      getOriginStorageKey(robotId)
    );

    if (!saved) {
      return null;
    }

    const parsed = JSON.parse(saved);

    if (
      !parsed ||
      !Number.isFinite(Number(parsed.x)) ||
      !Number.isFinite(Number(parsed.y))
    ) {
      return null;
    }

    return {
      x: Number(parsed.x),
      y: Number(parsed.y),
    };
  } catch (error) {
    console.error(
      '[Robot3DView] 저장된 원점 복원 실패:',
      error
    );

    return null;
  }
}


function savePath(robotId, path) {
  if (!robotId || !Array.isArray(path)) {
    return;
  }

  try {
    sessionStorage.setItem(
      getPathStorageKey(robotId),
      JSON.stringify(path)
    );
  } catch (error) {
    console.error(
      '[Robot3DView] 경로 저장 실패:',
      error
    );
  }
}


function saveOrigin(robotId, origin) {
  if (
    !robotId ||
    !origin ||
    !Number.isFinite(origin.x) ||
    !Number.isFinite(origin.y)
  ) {
    return;
  }

  try {
    sessionStorage.setItem(
      getOriginStorageKey(robotId),
      JSON.stringify(origin)
    );
  } catch (error) {
    console.error(
      '[Robot3DView] 원점 저장 실패:',
      error
    );
  }
}

function RobotImage({ position, heading }) {
  const texture = useTexture(robotImage);

  return (
    <mesh
      position={[
        position.x,
        0.08,
        position.y,
      ]}
      rotation={[
        -Math.PI / 2,
        0,
        -heading,
      ]}
    >
      <planeGeometry args={[1.6, 1.05]} />

      <meshBasicMaterial
        transparent
        alphaTest={0.05}
        side={THREE.DoubleSide}
        depthWrite={false}
      >
        {/* Own the texture instance; useTexture's cached result is shared. */}
        <texture
          attach="map"
          args={[texture.image]}
          colorSpace={THREE.SRGBColorSpace}
          needsUpdate
        />
      </meshBasicMaterial>
    </mesh>
  );
}

function RobotCenter({ position }) {
  return (
    <mesh
      position={[
        position.x,
        0.035,
        position.y,
      ]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <circleGeometry args={[0.08, 32]} />

      <meshBasicMaterial
        color="#ff1744"
        transparent
        opacity={0.9}
      />
    </mesh>
  );
}

function ErrorRange({
  position,
  radius = 0.8,
}) {
  const ringRef = useRef(null);

  useFrame(({ clock }) => {
    if (!ringRef.current) {
      return;
    }

    const pulse =
      1 +
      Math.sin(clock.elapsedTime * 2) *
        0.04;

    ringRef.current.scale.set(
      pulse,
      pulse,
      pulse
    );
  });

  return (
    <group
      ref={ringRef}
      position={[
        position.x,
        0.025,
        position.y,
      ]}
    >
      {/* 바깥 링 */}
      <mesh
        rotation={[
          -Math.PI / 2,
          0,
          0,
        ]}
      >
        <ringGeometry
          args={[
            radius - 0.015,
            radius,
            64,
          ]}
        />

        <meshBasicMaterial
          color="#ff1744"
          transparent
          opacity={0.45}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 안쪽 영역 */}
      <mesh
        rotation={[
          -Math.PI / 2,
          0,
          0,
        ]}
      >
        <circleGeometry
          args={[radius, 64]}
        />

        <meshBasicMaterial
          color="#ff1744"
          transparent
          opacity={0.035}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function RobotPath({ path }) {
  if (!path || path.length < 2) {
    return null;
  }

  return (
    <Line
      points={path}
      color="#ff1744"
      lineWidth={2}
      transparent
      opacity={0.8}
    />
  );
}

function StartPoint({ position }) {
  if (!position) {
    return null;
  }

  return (
    <group
      position={[
        position[0],
        0.04,
        position[2],
      ]}
    >
      <mesh
        rotation={[
          -Math.PI / 2,
          0,
          0,
        ]}
      >
        <ringGeometry
          args={[0.12, 0.15, 32]}
        />

        <meshBasicMaterial
          color="#22c55e"
          transparent
          opacity={0.8}
        />
      </mesh>

      <Text
        position={[0, 0.05, 0]}
        rotation={[
          -Math.PI / 2,
          0,
          0,
        ]}
        fontSize={0.18}
        color="#22c55e"
        anchorX="center"
        anchorY="middle"
      >
        START
      </Text>
    </group>
  );
}

function CameraFollow({
  position,
  initialized,
}) {
  const { camera, controls } = useThree();

  const cameraInitializedRef =
    useRef(false);

  useEffect(() => {
    if (!initialized || !position) {
      return;
    }

    if (cameraInitializedRef.current) {
      return;
    }

    camera.position.set(
      position.x + 6,
      7,
      position.y + 6
    );

    if (controls) {
      controls.target.set(
        position.x,
        0,
        position.y
      );

      controls.update();
    }

    cameraInitializedRef.current = true;
  }, [
    initialized,
    position,
    camera,
    controls,
  ]);

  useFrame((_, delta) => {
    if (
      !initialized ||
      !position ||
      !cameraInitializedRef.current
    ) {
      return;
    }

    const smooth =
      1 - Math.exp(-2.5 * delta);

    const robotTarget =
      new THREE.Vector3(
        position.x,
        0,
        position.y
      );

    const desiredCameraPosition =
      new THREE.Vector3(
        position.x + 6,
        7,
        position.y + 6
      );

    camera.position.lerp(
      desiredCameraPosition,
      smooth
    );

    if (controls) {
      controls.target.lerp(
        robotTarget,
        smooth
      );

      controls.update();
    }
  });

  return null;
}


// ============================================================
// 7. Robot3DView
// ============================================================

export default function Robot3DView({ robotId, missionId, zoneId }) {
  const normalizedRobotId = String(robotId ?? '').trim();
  const normalizedMissionId = String(missionId ?? '');
  const scopeKey = JSON.stringify([normalizedRobotId, normalizedMissionId, String(zoneId ?? '')]);
  // Each assignment owns its connection, pose, path and camera state.
  return <RobotTrackingView key={scopeKey} robotId={normalizedRobotId} missionId={normalizedMissionId} storageKey={scopeKey} />;
}

function RobotTrackingView({ robotId, missionId, storageKey }) {


  const normalizedRobotId =
    String(robotId || '').trim();

  const [path, setPath] = useState(() =>
    loadSavedPath(storageKey)
  );

  const originRef =
    useRef(
      loadSavedOrigin(storageKey)
    );

  const getInitialPose = () => {
    const savedPath =
      loadSavedPath(storageKey);

    if (
      savedPath.length > 0
    ) {
      const last =
        savedPath[savedPath.length - 1];

      return {
        x: Number(last[0]) || 0,
        y: Number(last[2]) || 0,
        heading: 0,
      };
    }

    return {
      x: 0,
      y: 0,
      heading: 0,
    };
  };


  const [robotPose, setRobotPose] =
    useState(getInitialPose);

  const [initialized, setInitialized] =
    useState(
      () =>
        loadSavedPath(
          storageKey
        ).length > 0
    );

  const [connected, setConnected] =
    useState(false);
  const lastPositionRef =
    useRef(null);
  const lastHeadingRef = useRef(0);

  useEffect(() => {

    if (!robotId) return undefined;

    let active = true;




    const sensorTopic = `/topic/sensors/${normalizedRobotId}`;
    const stompClient =
      new Client({

        webSocketFactory: () =>
          new SockJS(
            `${BACKEND_URL}/ws`
          ),

        connectHeaders: {
          Authorization:
            `Bearer ${
              localStorage.getItem(
                'token'
              ) || ''
            }`,
        },
        reconnectDelay: 5000,
        heartbeatIncoming: 10000,
        heartbeatOutgoing: 10000,

        onConnect: () => {
          if (!active) return;

          console.log(
            `[Robot3DView] 센서 연결 성공: ${sensorTopic}`
          );

          setConnected(true);


          stompClient.subscribe(
            sensorTopic,
            (message) => {
              if (!active) return;

              try {

                const data =
                  JSON.parse(
                    message.body
                  );

                console.log(
                '[Robot3DView] STOMP RAW:',
                data
                );

                if (!data || typeof data !== 'object') return;
                // A missing missionId keeps legacy sensor publishers compatible.
                if (missionId !== '' && Object.hasOwn(data, 'missionId')
                    && String(data.missionId) !== missionId) return;

                // ==========================================
                // 로봇 ID 확인
                // ==========================================


                const receivedRobotId =
                  String(
                    data.robotId || ''
                  ).trim();
                

                if (
                  receivedRobotId.toLowerCase() !==
                  normalizedRobotId.toLowerCase()
                ) {
                  return;
                }

                const position = data.position;
                

                if (!position) {
                  return;
                }
                const rawX =
                  Number(
                    position.posX
                  );

                const rawY =
                  Number(
                    position.posY
                  );

                const rawHeading =
                  Number(
                    position.heading
                  );

                if (
                  !Number.isFinite(rawX) ||
                  !Number.isFinite(rawY)
                ) {
                  return;
                }

                if (
                  originRef.current === null
                ) {

                  originRef.current = {
                    x: rawX,
                    y: rawY,
                  };

                  saveOrigin(
                    storageKey,
                    originRef.current
                  );

                  console.log(
                    '[Robot3DView] 원점 설정:',
                    originRef.current
                  );
                }
                const relativeX =
                  rawX -
                  originRef.current.x;

                const relativeY =
                  rawY -
                  originRef.current.y;
                const heading =
                  Number.isFinite(
                    rawHeading
                  )
                    ? THREE.MathUtils.degToRad(
                        rawHeading
                      )
                    : lastHeadingRef.current;
                lastHeadingRef.current =
                  heading;
                setRobotPose({
                  x: relativeX,
                  y: relativeY,
                  heading,
                });
                setInitialized(true);
                const previous =
                  lastPositionRef.current;
                if (!previous) {

                  lastPositionRef.current = {
                    x: relativeX,
                    y: relativeY,
                  };


                  setPath(
                    (previousPath) => {

                      if (
                        previousPath.length === 0
                      ) {
                        const firstPoint = [
                          relativeX,
                          0.055,
                          relativeY,
                        ];

                        const nextPath = [
                          firstPoint,
                        ];

                        savePath(
                          storageKey,
                          nextPath
                        );

                        return nextPath;
                      }


                      const lastPoint =
                        previousPath[
                          previousPath.length - 1
                        ];


                      const lastX =
                        Number(
                          lastPoint[0]
                        );

                      const lastY =
                        Number(
                          lastPoint[2]
                        );


                      const distanceFromLast =
                        Math.sqrt(
                          Math.pow(
                            relativeX -
                              lastX,
                            2
                          ) +
                          Math.pow(
                            relativeY -
                              lastY,
                            2
                          )
                        );

                      if (
                        distanceFromLast < 0.01
                      ) {
                        return previousPath;
                      }


                      const newPoint = [
                        relativeX,
                        0.055,
                        relativeY,
                      ];


                      const nextPath = [
                        ...previousPath,
                        newPoint,
                      ];


                      const limitedPath =
                        nextPath.length > 3000
                          ? nextPath.slice(-3000)
                          : nextPath;


                      savePath(
                        storageKey,
                        limitedPath
                      );


                      return limitedPath;
                    }
                  );

                  return;
                }
                const distance =
                  Math.sqrt(
                    Math.pow(
                      relativeX -
                        previous.x,
                      2
                    ) +
                    Math.pow(
                      relativeY -
                        previous.y,
                      2
                    )
                  );

                if (
                  distance < 0.01
                ) {
                  return;
                }

                lastPositionRef.current = {
                  x: relativeX,
                  y: relativeY,
                };

                setPath(
                  (previousPath) => {

                    const newPoint = [
                      relativeX,
                      0.055,
                      relativeY,
                    ];


                    const nextPath = [
                      ...previousPath,
                      newPoint,
                    ];


                    
                    const limitedPath =
                      nextPath.length > 3000
                        ? nextPath.slice(
                            -3000
                          )
                        : nextPath;


                    savePath(
                      storageKey,
                      limitedPath
                    );


                    return limitedPath;
                  }
                );

              } catch (error) {

                console.error(
                  '[Robot3DView] 센서 데이터 처리 실패:',
                  error
                );

              }

            }
          );

        },

        onStompError: (frame) => {
          if (!active) return;

          console.error(
            '[Robot3DView] STOMP 오류:',
            frame.headers,
            frame.body
          );

          setConnected(false);
        },

        onWebSocketError: (error) => {
          if (!active) return;

          console.error(
            '[Robot3DView] WebSocket 오류:',
            error
          );

          setConnected(false);
        },

        onWebSocketClose: () => {
          if (!active) return;

          setConnected(false);
        },

      });

    stompClient.activate();
    return () => {
      active = false;

      void stompClient.deactivate();
    };

  }, [robotId, missionId, normalizedRobotId, storageKey]);


  // ==========================================================
  // 시작점
  // ==========================================================


  const startPosition =
    path.length > 0
      ? path[0]
      : null;

  return (
    <div
      className="robot_3d_view"
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: '#05070a',
        borderRadius: '10px',
      }}
    >

      <Canvas
        camera={{
          position: [6, 7, 6],
          fov: 45,
          near: 0.1,
          far: 1000,
        }}
      >
        <Grid
          infiniteGrid
          cellSize={0.5}
          sectionSize={5}
          fadeDistance={80}
          fadeStrength={1}
          cellColor="#27313a"
          sectionColor="#46515c"
          position={[0, 0, 0]}
        />

        <RobotPath
          path={path}
        /> 
        <StartPoint
          position={startPosition}
        />
        <ErrorRange
          position={robotPose}
          radius={0.8}
        />
        <RobotImage
          position={robotPose}
          heading={robotPose.heading}
        />
        <RobotCenter
          position={robotPose}
        />
        <CameraFollow
          position={robotPose}
          initialized={initialized}
        />
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.08}
          minDistance={2}
          maxDistance={40}
          maxPolarAngle={
            Math.PI / 2.15
          }
        />

      </Canvas>
      <div
        style={{
          position: 'absolute',
          top: 18,
          left: 18,
          padding: '12px 16px',
          background:
            'rgba(5, 7, 10, 0.82)',
          border:
            '1px solid rgba(255, 23, 68, 0.3)',
          borderRadius: '6px',
          color: '#fff',
          fontFamily:
            'Rajdhani, sans-serif',
          pointerEvents: 'none',
        }}
      >

        <div
          style={{
            fontSize: '11px',
            color: '#94a3b8',
            letterSpacing: '1.5px',
            marginBottom: '5px',
          }}
        >
          DEAD RECKONING
        </div>


        <div
          style={{
            fontSize: '13px',
            color:
              connected
                ? '#22c55e'
                : '#ef4444',
            marginBottom: '8px',
          }}
        >
          ●{' '}
          {connected
            ? 'POSITION TRACKING'
            : 'CONNECTION WAITING'}
        </div>


        <div
          style={{
            fontSize: '13px',
            lineHeight: '1.6',
          }}
        >

          <div>
            X&nbsp;&nbsp;
            <strong>
              {robotPose.x.toFixed(2)}
            </strong>
            &nbsp;m
          </div>


          <div>
            Y&nbsp;&nbsp;
            <strong>
              {robotPose.y.toFixed(2)}
            </strong>
            &nbsp;m
          </div>


          <div>
            HEADING&nbsp;&nbsp;
            <strong>
              {(
                robotPose.heading *
                180 /
                Math.PI
              ).toFixed(1)}
            </strong>
            °
          </div>

        </div>

      </div>
      <div
        style={{
          position: 'absolute',
          top: 18,
          right: 18,
          padding: '8px 12px',
          background:
            'rgba(5, 7, 10, 0.82)',
          border:
            '1px solid rgba(255, 23, 68, 0.25)',
          borderRadius: '5px',
          color: '#94a3b8',
          fontSize: '11px',
          fontFamily:
            'Rajdhani, sans-serif',
          letterSpacing: '1px',
          pointerEvents: 'none',
        }}
      >
        ROBOT : {robotId || '-'}
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: 18,
          right: 18,
          padding: '7px 11px',
          background:
            'rgba(5, 7, 10, 0.78)',
          color: '#64748b',
          fontSize: '10px',
          fontFamily:
            'Rajdhani, sans-serif',
          pointerEvents: 'none',
        }}
      >
        TRACK POINTS : {path.length}
      </div>

    </div>
  );
}
