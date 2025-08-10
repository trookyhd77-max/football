
import React, { useRef, useEffect, useCallback, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Environment, ContactShadows, Sparkles, useTexture, useGLTF, Effects } from '@react-three/drei'
import { EffectComposer, SSAO, Bloom, SMAA, DepthOfField, Noise } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import { Physics, useSphere, useBox } from '@react-three/cannon'
import * as THREE from 'three'

// -- Utility: keyboard input
function useKeyboard() {
  const keys = useRef({})
  useEffect(() => {
    const down = (e) => (keys.current[e.code] = true)
    const up = (e) => (keys.current[e.code] = false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])
  return keys
}

// -- Turf mesh with simple stripe shading using normals and noise texture
function Turf({ size=[40,26] }){
  const map = useTexture('https://cdn.pixabay.com/photo/2016/03/09/09/17/grass-1245867_1280.jpg') // nice tiling grass image
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(size[0]/4, size[1]/4)
  return (
    <mesh rotation-x={-Math.PI/2} receiveShadow>
      <planeGeometry args={size} />
      <meshStandardMaterial map={map} roughness={1} metalness={0.02} />
    </mesh>
  )
}

// -- Ball with physics
function Ball({ position=[0,0.4,0], setKickRef }){
  const [ref, api] = useSphere(() => ({ mass: 0.45, position, args: 0.22, linearDamping: 0.2, angularDamping: 0.9 }))
  useEffect(()=> api.angularDamping.set(0.9), [api])
  const kick = useCallback((dir, force=5)=>{
    api.applyImpulse([dir.x*force, 0.8 + Math.abs(dir.y)*force*0.5, dir.z*force], [0,0,0])
  },[api])
  useEffect(()=> { if(setKickRef) setKickRef.current = kick }, [setKickRef, kick])
  return (
    <mesh ref={ref} castShadow>
      <sphereGeometry args={[0.22, 64, 64]} />
      <meshPhysicalMaterial clearcoat={0.3} metalness={0.05} roughness={0.4} color="#ffffff" />
    </mesh>
  )
}

// -- Simple player body (placeholder) that orients to movement
function Player({ start=[-8,1,0], color='#1565c0', isUser=false, ballKickRef=null }){
  const ref = useRef()
  const keys = useKeyboard()
  const [meshRef, api] = useBox(()=>({ mass:80, position:start, args:[0.6,1.8,0.6], fixedRotation:true }))
  useFrame(()=>{
    if(!isUser) return
    const k = keys.current
    let x=0,z=0; const speed=5
    if(k['KeyW']||k['ArrowUp']) z -= 1
    if(k['KeyS']||k['ArrowDown']) z += 1
    if(k['KeyA']||k['ArrowLeft']) x -= 1
    if(k['KeyD']||k['ArrowRight']) x += 1
    const dir = new THREE.Vector3(x,0,z)
    if(dir.lengthSq()>0.001){
      dir.normalize()
      api.velocity.set(dir.x*speed, 0, dir.z*speed)
      // face movement
      const angle = Math.atan2(dir.x, dir.z)
      if(ref.current) ref.current.rotation.y = angle
    } else {
      api.velocity.set(0,0,0)
    }
    if(k['Space'] && ballKickRef && ballKickRef.current){
      // create a forward vector from current rotation for kick
      const forward = new THREE.Vector3(0,0,-1)
      if(ref.current) forward.applyQuaternion(ref.current.quaternion)
      ballKickRef.current(forward, 6)
    }
  })
  return (
    <group>
      <mesh ref={meshRef} castShadow>
        <boxGeometry args={[0.6,1.8,0.6]} />
        <meshStandardMaterial color={color} metalness={0.05} roughness={0.6} />
      </mesh>
      <group ref={ref} position={[0,0,0]} />
    </group>
  )
}

// -- Simple dramatic sunlight + fill lights component
function Lighting(){
  return (
    <group>
      <ambientLight intensity={0.08} />
      <directionalLight
        castShadow
        position={[12, 18, 10]}
        intensity={2.2}
        shadow-mapSize-width={4096}
        shadow-mapSize-height={4096}
        shadow-camera-near={0.5}
        shadow-camera-far={80}
        shadow-camera-left={-25}
        shadow-camera-right={25}
        shadow-camera-top={25}
        shadow-camera-bottom={-25}
      />
      <directionalLight position={[-8,5,-6]} intensity={0.4} />
      <hemisphereLight skyColor={'#b1e1ff'} groundColor={'#064'} intensity={0.25} />
    </group>
  )
}

export default function App(){
  const kickRef = useRef()
  const [score, setScore] = useState({us:0,them:0})
  return (
    <div style={{width:'100vw',height:'100vh',position:'relative'}}>
      <div className='controls'>WASD / Arrows: move • Space: kick</div>
      <div className='hud'>Score: {score.us} — {score.them}</div>
      <Canvas shadows camera={{position:[0,10,18], fov:50}}>
        <Environment preset='dawn' background={false} />
        <Lighting />
        <ContactShadows position={[0,0,0]} opacity={0.7} blur={3} far={8} />
        <Physics gravity={[0,-9.81,0]}>
          <Turf />
          <Ball position={[0,0.4,0]} setKickRef={kickRef} />
          <Player start={[-8,1,0]} color='#0b63d7' isUser={true} ballKickRef={kickRef} />
          <Player start={[-2,1,6]} color='#d95500' isUser={false} />
        </Physics>

        <OrbitControls makeDefault maxPolarAngle={1.45} minPolarAngle={0.3} enablePan={false} enableDamping />
        {/* Postprocessing */}
        <EffectComposer multisampling={4}>
          <SMAA />
          <SSAO samples={21} radius={0.6} intensity={20} luminanceInfluence={0.7} colorInfluence={0.3} />
          <Bloom luminanceThreshold={0.6} intensity={0.7} mipmapBlur />
          <DepthOfField focusDistance={0.02} focalLength={0.02} bokehScale={3} />
          <Noise opacity={0.03} />
        </EffectComposer>
      </Canvas>
    </div>
  )
}
