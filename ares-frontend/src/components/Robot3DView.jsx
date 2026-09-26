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


// ============================================================
// 1. 로봇 이미지
// ============================================================

function RobotImage({ position, heading }) {
  const texture = useTexture(robotImage);

  useEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
  }, [texture]);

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
        map={texture}
        transparent
        alphaTest={0.05}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}


// ============================================================
// 2. 로봇 중심점
// ============================================================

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


// ============================================================
// 3. 오차 범위
// ============================================================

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


// ============================================================
// 4. 실제 이동 경로
// ============================================================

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


// ============================================================
// 5. 시작 위치
// ============================================================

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


// ============================================================
// 6. 카메라 자동 추적
// ============================================================

function CameraFollow({ position }) {
  const { camera, controls } = useThree();

  const initializedRef = useRef(false);

  useEffect(() => {
    if (!position) {
      return;
    }

    // 첫 위치를 받았을 때만
    // 카메라의 초기 위치를 로봇 기준으로 잡는다.
    if (!initializedRef.current) {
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

      initializedRef.current = true;
    }
  }, [position, camera, controls]);

  useFrame((_, delta) => {
    if (!position) {
      return;
    }

    if (!initializedRef.current) {
      return;
    }

    const smooth =
      1 - Math.exp(-2.5 * delta);

    // --------------------------------------------------------
    // 로봇 위치
    // --------------------------------------------------------

    const robotTarget =
      new THREE.Vector3(
        position.x,
        0,
        position.y
      );


    // --------------------------------------------------------
    // 카메라가 유지할 거리
    // --------------------------------------------------------

    const desiredCameraPosition =
      new THREE.Vector3(
        position.x + 6,
        7,
        position.y + 6
      );


    // --------------------------------------------------------
    // 카메라를 로봇 방향으로 부드럽게 이동
    // --------------------------------------------------------

    camera.position.lerp(
      desiredCameraPosition,
      smooth
    );


    // --------------------------------------------------------
    // OrbitControls의 중심도 로봇을 따라간다.
    // --------------------------------------------------------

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

export default function Robot3DView({
  robotId,
}) {

  // ==========================================================
  // 현재 로봇 위치
  //
  // 화면에는 원점 기준 상대좌표를 사용한다.
  //
  // 예:
  // 실제 102.2, 34.43
  // 화면 0, 0
  // ==========================================================

  const [robotPose, setRobotPose] =
    useState({
      x: 0,
      y: 0,
      heading: 0,
    });


  // ==========================================================
  // 실제 이동 경로
  // ==========================================================

  const [path, setPath] =
    useState([]);


  // ==========================================================
  // WebSocket 연결 상태
  // ==========================================================

  const [connected, setConnected] =
    useState(false);


  // ==========================================================
  // 원점
  //
  // 첫 번째 센서 좌표를 저장한다.
  // ==========================================================

  const originRef =
    useRef(null);


  // ==========================================================
  // 직전 위치
  // ==========================================================

  const lastPositionRef =
    useRef(null);


  // ==========================================================
  // robotId 변경 시 상태 초기화
  // ==========================================================

  useEffect(() => {

    originRef.current = null;

    lastPositionRef.current = null;

    setRobotPose({
      x: 0,
      y: 0,
      heading: 0,
    });

    setPath([]);

  }, [robotId]);


  // ==========================================================
  // WebSocket 센서 연결
  // ==========================================================

  useEffect(() => {

    if (!robotId) {
      setConnected(false);

      return undefined;
    }


    const normalizedRobotId =
      String(robotId).trim();


    if (!normalizedRobotId) {
      setConnected(false);

      return undefined;
    }


    const sensorTopic =
      `/topic/sensors/${normalizedRobotId}`;


    // ========================================================
    // STOMP Client
    // ========================================================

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


        // ====================================================
        // 연결 성공
        // ====================================================

        onConnect: () => {

          console.log(
            `[Robot3DView] 센서 연결 성공: ${sensorTopic}`
          );

          setConnected(true);


          stompClient.subscribe(
            sensorTopic,
            (message) => {

              try {

                const data =
                  JSON.parse(
                    message.body
                  );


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


                // ==========================================
                // position 확인
                // ==========================================

                const position =
                  data.position;


                if (!position) {
                  return;
                }


                // ==========================================
                // 실제 센서 데이터
                // ==========================================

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


                // ==========================================
                // 좌표 검증
                // ==========================================

                if (
                  !Number.isFinite(rawX) ||
                  !Number.isFinite(rawY)
                ) {
                  return;
                }


                // ==========================================
                // 1. 첫 좌표를 원점으로 설정
                // ==========================================

                if (
                  originRef.current === null
                ) {

                  originRef.current = {
                    x: rawX,
                    y: rawY,
                  };


                  console.log(
                    '[Robot3DView] 원점 설정:',
                    originRef.current
                  );
                }


                // ==========================================
                // 2. 절대좌표 → 상대좌표
                // ==========================================

                const relativeX =
                  rawX -
                  originRef.current.x;

                const relativeY =
                  rawY -
                  originRef.current.y;


                // ==========================================
                // 3. Heading degree → radian
                //
                // 센서:
                //   17.8°
                //
                // Three.js:
                //   0.3107 rad
                // ==========================================

                const heading =
                  Number.isFinite(
                    rawHeading
                  )
                    ? THREE.MathUtils.degToRad(
                        rawHeading
                      )
                    : 0;


                // ==========================================
                // 현재 위치 업데이트
                // ==========================================

                setRobotPose({
                  x: relativeX,
                  y: relativeY,
                  heading,
                });


                // ==========================================
                // 이전 위치
                // ==========================================

                const previous =
                  lastPositionRef.current;


                // ==========================================
                // 첫 위치라면
                // ==========================================

                if (!previous) {

                  lastPositionRef.current = {
                    x: relativeX,
                    y: relativeY,
                  };


                  setPath([
                    [
                      relativeX,
                      0.055,
                      relativeY,
                    ],
                  ]);


                  return;
                }


                // ==========================================
                // 이동 거리 계산
                // ==========================================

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


                // ==========================================
                // 1cm 미만 움직임은
                // 경로에 추가하지 않는다.
                // ==========================================

                if (distance < 0.01) {
                  return;
                }


                // ==========================================
                // 마지막 위치 저장
                // ==========================================

                lastPositionRef.current = {
                  x: relativeX,
                  y: relativeY,
                };


                // ==========================================
                // 경로 추가
                // ==========================================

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


                    // 너무 길어지는 것을 방지
                    if (
                      nextPath.length >
                      3000
                    ) {
                      return nextPath.slice(
                        -3000
                      );
                    }


                    return nextPath;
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


        // ====================================================
        // STOMP 오류
        // ====================================================

        onStompError: (frame) => {

          console.error(
            '[Robot3DView] STOMP 오류:',
            frame.headers,
            frame.body
          );

          setConnected(false);
        },


        // ====================================================
        // WebSocket 오류
        // ====================================================

        onWebSocketError: (error) => {

          console.error(
            '[Robot3DView] WebSocket 오류:',
            error
          );

          setConnected(false);
        },


        // ====================================================
        // WebSocket 종료
        // ====================================================

        onWebSocketClose: () => {

          setConnected(false);
        },

      });


    // ========================================================
    // WebSocket 연결
    // ========================================================

    stompClient.activate();


    // ========================================================
    // cleanup
    // ========================================================

    return () => {

      setConnected(false);

      originRef.current = null;

      lastPositionRef.current = null;

      void stompClient.deactivate();

    };

  }, [robotId]);


  // ==========================================================
  // 시작점
  // ==========================================================

  const startPosition =
    path.length > 0
      ? path[0]
      : null;


  // ==========================================================
  // 화면
  // ==========================================================

  return (
    <div
      className="robot_3d_view"
      style={{
        width: '100%',
        height: '100%',
        minHeight: '520px',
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

        {/* ================================================== */}
        {/* 바닥 Grid */}
        {/* ================================================== */}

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


        {/* ================================================== */}
        {/* 실제 이동 경로 */}
        {/* ================================================== */}

        <RobotPath
          path={path}
        />


        {/* ================================================== */}
        {/* 시작점 */}
        {/* ================================================== */}

        <StartPoint
          position={startPosition}
        />


        {/* ================================================== */}
        {/* 오차 범위 */}
        {/* ================================================== */}

        <ErrorRange
          position={robotPose}
          radius={0.8}
        />


        {/* ================================================== */}
        {/* 실제 로봇 이미지 */}
        {/* ================================================== */}

        <RobotImage
          position={robotPose}
          heading={robotPose.heading}
        />


        {/* ================================================== */}
        {/* 로봇 중심 */}
        {/* ================================================== */}

        <RobotCenter
          position={robotPose}
        />


        {/* ================================================== */}
        {/* 자동 카메라 추적 */}
        {/* ================================================== */}

        <CameraFollow
          position={robotPose}
        />


        {/* ================================================== */}
        {/* 마우스 카메라 */}
        {/* ================================================== */}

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


      {/* ==================================================== */}
      {/* 좌측 상단 HUD */}
      {/* ==================================================== */}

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


      {/* ==================================================== */}
      {/* 우측 상단 Robot ID */}
      {/* ==================================================== */}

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


      {/* ==================================================== */}
      {/* 우측 하단 경로 포인트 */}
      {/* ==================================================== */}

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