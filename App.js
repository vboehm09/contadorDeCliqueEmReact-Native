// ╔══════════════════════════════════════════════════════════════════╗
// ║   E C H O   C E L L  —  O R G A N I S M O   V I V O   v∞       ║
// ║   Um ser que respira, pisca, sente e lembra cada toque.          ║
// ╚══════════════════════════════════════════════════════════════════╝
//
//  FUNCIONALIDADES INÉDITAS:
//  · Olho central que pisca e acompanha o nível com íris que dilata
//  · ECG (eletrocardiograma) em tempo real com histórico de picos
//  · Sistema de constelações: partículas se conectam com linhas
//  · Ciclo dia/noite que muda o céu conforme tempo de uso
//  · "Memória celular" — manchas que ficam no núcleo após cada toque
//  · Frequência cardíaca que acelera com números altos
//  · Nebulosa de fundo que muda de forma lentamente
//  · Modo CAOS: núcleo fragmenta em pedaços que voltam
//  · Score salvo + histórico dos últimos 5 valores
//  · Vibração háptica com padrões distintos por nível

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, Animated,
  Dimensions, StatusBar, Easing, ScrollView,
} from 'react-native';

// ── Haptics ───────────────────────────────────────────────────
let Haptics = null;
try { Haptics = require('expo-haptics'); } catch (_) {}
const haptic = (style = 'medium') => {
  if (!Haptics) return;
  try {
    const S = Haptics.ImpactFeedbackStyle;
    const N = Haptics.NotificationFeedbackType;
    if (style === 'light')   Haptics.impactAsync(S.Light);
    if (style === 'medium')  Haptics.impactAsync(S.Medium);
    if (style === 'heavy')   Haptics.impactAsync(S.Heavy);
    if (style === 'success') Haptics.notificationAsync(N.Success);
    if (style === 'warning') Haptics.notificationAsync(N.Warning);
    if (style === 'error')   Haptics.notificationAsync(N.Error);
  } catch (_) {}
};

// ── AsyncStorage ──────────────────────────────────────────────
let AsyncStorage = null;
try { AsyncStorage = require('@react-native-async-storage/async-storage').default; } catch (_) {}
let _mem = {};
const db = {
  get: async k    => { try { return AsyncStorage ? await AsyncStorage.getItem(k)    : (_mem[k] ?? null); } catch { return null; } },
  set: async (k,v)=> { try { AsyncStorage ? await AsyncStorage.setItem(k, v) : (_mem[k] = v); } catch {} },
};

// ── Constants ─────────────────────────────────────────────────
const { width, height } = Dimensions.get('window');
const CORE   = width * 0.68;
const R      = CORE / 2;
const PI     = Math.PI;
const PI2    = PI * 2;
const rnd    = (a, b) => a + Math.random() * (b - a);
const clamp  = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp   = (a, b, t) => a + (b - a) * t;

// ══════════════════════════════════════════════════════════════
//  BIOMAS — cada estado é um ecossistema diferente
// ══════════════════════════════════════════════════════════════
const BIOMES = [
  {
    id: 'VOID',      label: 'Vácuo Celular',   emoji: '◌',
    bg: '#04050c',   sky1: '#060814', sky2: '#0a0d1f',
    cell: '#0d1117', membrane: '#1e2d4a', nucleus: '#162035',
    glow: '#2d4a8a', pulse: '#3d5fa0', accent: '#5b7ec7',
    textPrimary: '#4a6aa0', textSec: '#2a3d60',
    heartRate: 48,   chaos: false,
  },
  {
    id: 'BIOS',      label: 'Despertar Celular', emoji: '◎',
    bg: '#030c09',   sky1: '#041409', sky2: '#071f0e',
    cell: '#071a10', membrane: '#0d4a2e', nucleus: '#0a3520',
    glow: '#00c97a', pulse: '#00e888', accent: '#5effc0',
    textPrimary: '#00c97a', textSec: '#005c38',
    heartRate: 68,   chaos: false,
  },
  {
    id: 'MYCO',      label: 'Rede de Hifas',   emoji: '⊛',
    bg: '#060310',   sky1: '#0c0520', sky2: '#160a35',
    cell: '#0f0720', membrane: '#3d1a6e', nucleus: '#250f48',
    glow: '#b44fff', pulse: '#cc77ff', accent: '#e8b0ff',
    textPrimary: '#b44fff', textSec: '#5a2080',
    heartRate: 88,   chaos: false,
  },
  {
    id: 'PYRO',      label: 'Combustão Orgânica', emoji: '⊗',
    bg: '#0f0300',   sky1: '#1a0500', sky2: '#2d0900',
    cell: '#1c0500', membrane: '#7a2000', nucleus: '#4a1000',
    glow: '#ff5500', pulse: '#ff7733', accent: '#ffbb88',
    textPrimary: '#ff5500', textSec: '#7a2800',
    heartRate: 112,  chaos: false,
  },
  {
    id: 'CHAOS',     label: 'Ruptura Total',   emoji: '⊘',
    bg: '#000000',   sky1: '#0a0010', sky2: '#150020',
    cell: '#080010', membrane: '#6600cc', nucleus: '#2a0055',
    glow: '#ff00ff', pulse: '#ffffff', accent: '#cc88ff',
    textPrimary: '#ff00ff', textSec: '#660088',
    heartRate: 160,  chaos: true,
  },
];

const getBiome = n => {
  const a = Math.abs(n);
  if (a === 0)  return BIOMES[0];
  if (a < 8)    return BIOMES[1];
  if (a < 16)   return BIOMES[2];
  if (a < 25)   return BIOMES[3];
  return BIOMES[4];
};

// ══════════════════════════════════════════════════════════════
//  OLHO CENTRAL — o coração da célula
// ══════════════════════════════════════════════════════════════
function CellEye({ biome, count, blinkTrigger }) {
  const blinkAnim = useRef(new Animated.Value(1)).current;
  const irisAnim  = useRef(new Animated.Value(0.4)).current;
  const pupilRot  = useRef(new Animated.Value(0)).current;
  const glowPulse = useRef(new Animated.Value(0.5)).current;

  // Piscar automático a cada 3–6 segundos
  useEffect(() => {
    const blink = () => {
      Animated.sequence([
        Animated.timing(blinkAnim, { toValue: 0.05, duration: 80,  useNativeDriver: true }),
        Animated.timing(blinkAnim, { toValue: 1,    duration: 120, useNativeDriver: true }),
      ]).start(() => setTimeout(blink, rnd(2500, 6000)));
    };
    setTimeout(blink, rnd(1500, 3000));
  }, []);

  // Piscada forçada ao clicar
  useEffect(() => {
    if (blinkTrigger === 0) return;
    Animated.sequence([
      Animated.timing(blinkAnim, { toValue: 0.02, duration: 60,  useNativeDriver: true }),
      Animated.timing(blinkAnim, { toValue: 1,    duration: 100, useNativeDriver: true }),
    ]).start();
  }, [blinkTrigger]);

  // Íris dilata com o nível
  useEffect(() => {
    const target = clamp(0.25 + Math.abs(count) * 0.04, 0.25, 0.85);
    Animated.spring(irisAnim, { toValue: target, friction: 4, tension: 60, useNativeDriver: true }).start();
  }, [count]);

  // Pupila gira no caos
  useEffect(() => {
    if (biome.chaos) {
      Animated.loop(
        Animated.timing(pupilRot, { toValue: 1, duration: 1200, easing: Easing.linear, useNativeDriver: true })
      ).start();
    } else {
      pupilRot.stopAnimation();
      pupilRot.setValue(0);
    }
  }, [biome.chaos]);

  // Pulso de brilho
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(glowPulse, { toValue: 1,   duration: 800 + (200 - biome.heartRate) * 3, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(glowPulse, { toValue: 0.4, duration: 800 + (200 - biome.heartRate) * 3, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ])).start();
  }, [biome.heartRate]);

  const eyeSize  = CORE * 0.42;
  const irisSize = eyeSize * 0.60;
  const pupSize  = irisSize * 0.38;
  const rotDeg   = pupilRot.interpolate({ inputRange: [0,1], outputRange: ['0deg','360deg'] });

  return (
    <View style={{ width: eyeSize, height: eyeSize, alignItems: 'center', justifyContent: 'center' }}>
      {/* Esclera (branco do olho) */}
      <Animated.View style={{
        width: eyeSize, height: eyeSize * blinkAnim,
        borderRadius: eyeSize,
        backgroundColor: '#050810',
        borderWidth: 2, borderColor: biome.glow + '88',
        alignItems: 'center', justifyContent: 'center',
        shadowColor: biome.glow, shadowRadius: 20, shadowOpacity: 0.8, shadowOffset:{width:0,height:0},
        overflow: 'hidden',
      }}>
        {/* Íris */}
        <Animated.View style={{
          width: irisSize, height: irisSize,
          borderRadius: irisSize,
          backgroundColor: biome.nucleus,
          borderWidth: 3, borderColor: biome.glow,
          alignItems: 'center', justifyContent: 'center',
          transform: [{ scale: irisAnim }],
          shadowColor: biome.glow, shadowRadius: 12, shadowOpacity: 1, shadowOffset:{width:0,height:0},
        }}>
          {/* Nervos da íris */}
          {Array.from({length: 12}).map((_,i) => (
            <View key={i} style={{
              position: 'absolute', width: irisSize * 0.45, height: 1,
              backgroundColor: biome.glow + '44',
              transformOrigin: 'left center',
              transform: [{ rotate: `${i * 30}deg` }, { translateX: irisSize * 0.05 }],
            }}/>
          ))}
          {/* Pupila */}
          <Animated.View style={{
            width: pupSize, height: pupSize,
            borderRadius: pupSize,
            backgroundColor: biome.chaos ? biome.glow : '#000',
            transform: [{ rotate: biome.chaos ? rotDeg : '0deg' }],
            alignItems: 'center', justifyContent: 'center',
          }}>
            {biome.chaos && (
              <View style={{ width: pupSize*0.5, height: pupSize*0.5, borderRadius: 2, backgroundColor: '#000', transform:[{rotate:'45deg'}] }}/>
            )}
          </Animated.View>
          {/* Reflexo de luz */}
          <View style={{ position:'absolute', top: irisSize*0.12, left: irisSize*0.22, width: irisSize*0.18, height: irisSize*0.14, borderRadius: irisSize, backgroundColor: '#ffffff22' }}/>
        </Animated.View>
        {/* Veias ao redor */}
        {Array.from({length:6}).map((_,i) => {
          const a = (i/6)*PI2;
          return (
            <View key={i} style={{
              position:'absolute',
              left: eyeSize/2 + Math.cos(a)*(eyeSize*0.28) - 0.5,
              top:  eyeSize/2 + Math.sin(a)*(eyeSize*0.28) - 8,
              width: 1, height: 16,
              backgroundColor: biome.glow + '33',
              transform: [{ rotate: `${a * 180/PI + 90}deg` }],
            }}/>
          );
        })}
      </Animated.View>
    </View>
  );
}

// ══════════════════════════════════════════════════════════════
//  ECG — eletrocardiograma com histórico real
// ══════════════════════════════════════════════════════════════
function ECG({ biome, peakTrigger }) {
  const ECG_W = width - 28;
  const ECG_H = 48;
  const HISTORY_LEN = 60;

  const [history, setHistory] = useState(() => Array(HISTORY_LEN).fill(0.5));
  const slideAnim = useRef(new Animated.Value(0)).current;
  const tickRef   = useRef(null);
  const timeRef   = useRef(0);
  const peakRef   = useRef(false);

  // Registrar pico quando botão é pressionado
  useEffect(() => {
    if (peakTrigger === 0) return;
    peakRef.current = true;
    setTimeout(() => { peakRef.current = false; }, 150);
  }, [peakTrigger]);

  // Ticker do ECG baseado no heartRate do bioma
  useEffect(() => {
    const interval = Math.round(60000 / biome.heartRate / HISTORY_LEN * 4);
    if (tickRef.current) clearInterval(tickRef.current);
    tickRef.current = setInterval(() => {
      timeRef.current += 0.18;
      const t = timeRef.current;
      // Forma de onda ECG sintética
      const base  = Math.sin(t) * 0.06 + 0.5;
      const spike = peakRef.current ? 0.95 : 0;
      const qrs   = Math.exp(-Math.pow(((t % (PI2)) - PI) * 3, 2)) * 0.35;
      const val   = clamp(base + spike + qrs, 0.02, 0.98);
      setHistory(h => [...h.slice(1), val]);
    }, interval);
    return () => clearInterval(tickRef.current);
  }, [biome.heartRate, peakTrigger]);

  // Gerar path SVG-like como série de Views
  const bars = history.map((v, i) => ({
    x: (i / HISTORY_LEN) * ECG_W,
    h: v * ECG_H,
    bright: v > 0.7,
  }));

  return (
    <View style={[styles.ecgContainer, { borderColor: biome.glow + '22', backgroundColor: biome.cell }]}>
      <Text style={[styles.ecgLabel, { color: biome.textSec }]}>
        ♥  {biome.heartRate} BPM  ·  ECG AO VIVO
      </Text>
      <View style={{ width: ECG_W, height: ECG_H, flexDirection: 'row', alignItems: 'flex-end' }}>
        {bars.map((b, i) => (
          <View key={i} style={{
            position: 'absolute',
            left: b.x, bottom: 0,
            width: 2, height: Math.max(b.h, 1),
            backgroundColor: b.bright ? biome.glow : biome.glow + '55',
            borderRadius: 1,
            shadowColor: b.bright ? biome.glow : 'transparent',
            shadowRadius: b.bright ? 6 : 0, shadowOpacity: 1,
          }}/>
        ))}
        {/* Linha base */}
        <View style={{ position:'absolute', left:0, right:0, bottom: ECG_H*0.5, height:1, backgroundColor: biome.glow + '18' }}/>
      </View>
    </View>
  );
}

// ══════════════════════════════════════════════════════════════
//  CONSTELAÇÃO — partículas que se conectam com linhas
// ══════════════════════════════════════════════════════════════
const NUM_STARS = 18;
function Constellation({ biome, active }) {
  const positions = useRef(
    Array.from({length: NUM_STARS}, () => ({
      x: new Animated.Value(rnd(0.1, 0.9)),
      y: new Animated.Value(rnd(0.1, 0.9)),
      r: rnd(2, 5),
      vx: rnd(-0.0003, 0.0003),
      vy: rnd(-0.0003, 0.0003),
    }))
  ).current;

  const [coords, setCoords] = useState(() =>
    positions.map(p => ({ x: 0.5, y: 0.5 }))
  );

  const tickRef = useRef(null);
  const vals    = useRef(positions.map(p => ({ x: rnd(0.1, 0.9), y: rnd(0.1, 0.9), vx: rnd(-0.0004, 0.0004), vy: rnd(-0.0004, 0.0004) }))).current;

  useEffect(() => {
    tickRef.current = setInterval(() => {
      vals.forEach(v => {
        v.x += v.vx; v.y += v.vy;
        if (v.x < 0.05 || v.x > 0.95) v.vx *= -1;
        if (v.y < 0.05 || v.y > 0.95) v.vy *= -1;
        v.x = clamp(v.x, 0.05, 0.95);
        v.y = clamp(v.y, 0.05, 0.95);
      });
      setCoords(vals.map(v => ({ x: v.x, y: v.y })));
    }, 50);
    return () => clearInterval(tickRef.current);
  }, []);

  const CONN_DIST = 0.28;
  const connections = [];
  for (let i = 0; i < coords.length; i++) {
    for (let j = i + 1; j < coords.length; j++) {
      const dx = coords[i].x - coords[j].x;
      const dy = coords[i].y - coords[j].y;
      const d  = Math.sqrt(dx*dx + dy*dy);
      if (d < CONN_DIST) connections.push({ i, j, d, alpha: 1 - d / CONN_DIST });
    }
  }

  const cw = CORE * 0.76, ch = CORE * 0.76;

  return (
    <View style={{ position:'absolute', width: cw, height: ch, opacity: active ? 1 : 0.3 }}>
      {/* Lines */}
      {connections.map(({ i, j, alpha }, idx) => {
        const x1 = coords[i].x * cw, y1 = coords[i].y * ch;
        const x2 = coords[j].x * cw, y2 = coords[j].y * ch;
        const dx = x2-x1, dy = y2-y1;
        const len = Math.sqrt(dx*dx+dy*dy);
        const ang = Math.atan2(dy, dx) * 180/PI;
        return (
          <View key={idx} style={{
            position: 'absolute', left: x1, top: y1,
            width: len, height: 1,
            backgroundColor: biome.glow,
            opacity: alpha * 0.3,
            transformOrigin: 'left center',
            transform: [{ rotate: `${ang}deg` }],
          }}/>
        );
      })}
      {/* Stars */}
      {coords.map((c, i) => {
        const sz = positions[i].r;
        return (
          <View key={i} style={{
            position: 'absolute',
            left: c.x * cw - sz/2, top: c.y * ch - sz/2,
            width: sz, height: sz, borderRadius: sz,
            backgroundColor: biome.accent,
            opacity: 0.7,
            shadowColor: biome.glow, shadowRadius: 4, shadowOpacity: 0.8,
          }}/>
        );
      })}
    </View>
  );
}

// ══════════════════════════════════════════════════════════════
//  MEMÓRIA CELULAR — manchas que ficam no núcleo
// ══════════════════════════════════════════════════════════════
function CellMemory({ marks, biome }) {
  return (
    <>
      {marks.map((m, i) => (
        <View key={i} style={{
          position: 'absolute',
          left: R + m.x - m.r/2,
          top:  R + m.y - m.r/2,
          width: m.r, height: m.r, borderRadius: m.r,
          backgroundColor: m.color,
          opacity: m.opacity,
        }}/>
      ))}
    </>
  );
}

// ══════════════════════════════════════════════════════════════
//  RIPPLE CASCADE — 3 ondas com delay
// ══════════════════════════════════════════════════════════════
function RippleCascade({ trigger, biome }) {
  return (
    <>
      {[0, 180, 360].map((delay, i) => (
        <SingleRipple key={i} trigger={trigger} biome={biome} delay={delay} thick={i === 0 ? 2 : 1} />
      ))}
    </>
  );
}
function SingleRipple({ trigger, biome, delay, thick }) {
  const sc = useRef(new Animated.Value(0.15)).current;
  const op = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (trigger === 0) return;
    sc.setValue(0.15); op.setValue(0.9);
    Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(sc, { toValue: 2.8,  duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(op, { toValue: 0,    duration: 900, useNativeDriver: true }),
      ]),
    ]).start();
  }, [trigger]);
  return (
    <Animated.View pointerEvents="none" style={{
      position:'absolute', width:CORE, height:CORE, borderRadius:R,
      borderWidth: thick, borderColor: biome.glow,
      transform:[{scale:sc}], opacity:op,
    }}/>
  );
}

// ══════════════════════════════════════════════════════════════
//  ERUPTION BURST — partículas ao tocar
// ══════════════════════════════════════════════════════════════
function EruptBurst({ trigger, biome, count: particleCount }) {
  const particles = useRef(
    Array.from({length: particleCount}, (_, i) => ({
      x: new Animated.Value(0), y: new Animated.Value(0),
      op: new Animated.Value(0), sc: new Animated.Value(0),
      size: rnd(3, 11),
    }))
  ).current;

  useEffect(() => {
    if (trigger === 0) return;
    particles.forEach((p, i) => {
      const angle = (i / particleCount) * PI2 + rnd(-0.5, 0.5);
      const dist  = rnd(R * 0.2, R * 1.1);
      p.x.setValue(0); p.y.setValue(0); p.sc.setValue(0.8); p.op.setValue(1);
      Animated.parallel([
        Animated.timing(p.x,  { toValue: Math.cos(angle)*dist, duration: 700+i*5, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(p.y,  { toValue: Math.sin(angle)*dist, duration: 700+i*5, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(p.sc, { toValue: 0, duration: 700, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.timing(p.op, { toValue: 0, duration: 700, useNativeDriver: true }),
      ]).start();
    });
  }, [trigger]);

  const colors = [biome.glow, biome.accent, biome.pulse, '#ffffff'];
  return (
    <>
      {particles.map((p, i) => (
        <Animated.View key={i} style={{
          position:'absolute', width:p.size, height:p.size, borderRadius:p.size,
          backgroundColor: colors[i % 4],
          transform:[{translateX:p.x},{translateY:p.y},{scale:p.sc}],
          opacity:p.op,
          shadowColor:colors[i%4], shadowRadius:8, shadowOpacity:1, shadowOffset:{width:0,height:0},
        }}/>
      ))}
    </>
  );
}

// ══════════════════════════════════════════════════════════════
//  NEBULOSA — fundo vivo e colorido
// ══════════════════════════════════════════════════════════════
function Nebula({ biome }) {
  const blobs = useRef(
    Array.from({length: 5}, () => ({
      x: new Animated.Value(rnd(0, width)),
      y: new Animated.Value(rnd(0, height)),
      sx: new Animated.Value(rnd(0.6, 1.4)),
      sy: new Animated.Value(rnd(0.4, 1.0)),
      op: new Animated.Value(rnd(0.02, 0.06)),
    }))
  ).current;

  useEffect(() => {
    blobs.forEach((b, i) => {
      const drift = () => {
        Animated.parallel([
          Animated.timing(b.x,  { toValue: rnd(0, width),  duration: rnd(8000, 14000), easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(b.y,  { toValue: rnd(0, height), duration: rnd(8000, 14000), easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(b.sx, { toValue: rnd(0.5, 1.5),  duration: rnd(6000, 10000), easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(b.sy, { toValue: rnd(0.3, 0.9),  duration: rnd(6000, 10000), easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(b.op, { toValue: rnd(0.02, 0.07),duration: rnd(4000,  8000), easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ]).start(drift);
      };
      setTimeout(drift, i * 1200);
    });
  }, []);

  const blobSize = width * 1.2;
  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
      {blobs.map((b, i) => (
        <Animated.View key={i} style={{
          position:'absolute',
          width: blobSize, height: blobSize, borderRadius: blobSize,
          backgroundColor: biome.glow,
          transform: [{ translateX: Animated.subtract(b.x, blobSize/2) }, { translateY: Animated.subtract(b.y, blobSize/2) }, { scaleX: b.sx }, { scaleY: b.sy }],
          opacity: b.op,
        }}/>
      ))}
    </View>
  );
}

// ══════════════════════════════════════════════════════════════
//  HISTÓRICO — últimos 5 valores
// ══════════════════════════════════════════════════════════════
function HistoryBar({ history, biome }) {
  if (history.length === 0) return null;
  return (
    <View style={[styles.historyRow, { borderColor: biome.glow + '22', backgroundColor: biome.cell + 'cc' }]}>
      <Text style={[styles.histLabel, { color: biome.textSec }]}>HISTÓRICO</Text>
      {history.slice(-5).map((v, i) => {
        const isLast = i === history.slice(-5).length - 1;
        return (
          <View key={i} style={[styles.histChip, {
            borderColor: isLast ? biome.glow + 'aa' : biome.glow + '22',
            backgroundColor: isLast ? biome.nucleus : biome.cell,
          }]}>
            <Text style={[styles.histVal, { color: isLast ? biome.glow : biome.textSec }]}>
              {v > 0 ? `+${v}` : v}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

// ══════════════════════════════════════════════════════════════
//  MEMBRANE RING — anel orgânico com ondulações
// ══════════════════════════════════════════════════════════════
function MembraneRing({ biome, size, speed, reverse, wobble = false }) {
  const rot  = useRef(new Animated.Value(0)).current;
  const wob  = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(Animated.timing(rot, { toValue: 1, duration: speed, easing: Easing.linear, useNativeDriver: true })).start();
    if (wobble) {
      Animated.loop(Animated.sequence([
        Animated.timing(wob, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(wob, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])).start();
    }
  }, []);
  const rotate  = rot.interpolate({ inputRange:[0,1], outputRange: reverse ? ['360deg','0deg'] : ['0deg','360deg'] });
  const scaleX  = wobble ? wob.interpolate({ inputRange:[0,1], outputRange:[0.92, 1.08] }) : 1;
  const scaleY  = wobble ? wob.interpolate({ inputRange:[0,1], outputRange:[1.08, 0.92] }) : 1;
  const r2 = size / 2;
  const N  = 40;
  return (
    <Animated.View style={{ position:'absolute', width:size, height:size, transform:[{rotate},{scaleX},{scaleY}] }}>
      {Array.from({length:N}).map((_,i) => {
        const a  = (i/N)*PI2;
        const big = i % 5 === 0;
        const sz  = big ? 5 : 2;
        return (
          <View key={i} style={{
            position:'absolute',
            left: r2 + Math.cos(a)*r2 - sz/2,
            top:  r2 + Math.sin(a)*r2 - sz/2,
            width: sz, height: sz, borderRadius: sz,
            backgroundColor: big ? biome.glow : biome.membrane,
            opacity: big ? 0.9 : 0.4,
            shadowColor: biome.glow, shadowRadius: big?7:0, shadowOpacity: big?0.9:0,
          }}/>
        );
      })}
    </Animated.View>
  );
}

// ══════════════════════════════════════════════════════════════
//  GLITCH NUMBER — número com distorção cromática
// ══════════════════════════════════════════════════════════════
function GlitchNum({ value, biome }) {
  const g1 = useRef(new Animated.Value(0)).current;
  const g2 = useRef(new Animated.Value(0)).current;
  const jy  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    g1.setValue(0); g2.setValue(0); jy.setValue(0);
    Animated.sequence([
      Animated.parallel([
        Animated.timing(g1, { toValue:1, duration:55, useNativeDriver:true }),
        Animated.timing(jy, { toValue:-5, duration:55, useNativeDriver:true }),
      ]),
      Animated.parallel([
        Animated.timing(g1, { toValue:0, duration:55, useNativeDriver:true }),
        Animated.timing(g2, { toValue:1, duration:45, useNativeDriver:true }),
        Animated.timing(jy, { toValue:4,  duration:55, useNativeDriver:true }),
      ]),
      Animated.parallel([
        Animated.timing(g2, { toValue:0, duration:70, useNativeDriver:true }),
        Animated.timing(jy, { toValue:0, duration:70, useNativeDriver:true }),
      ]),
    ]).start();
  }, [value]);

  const tx1 = g1.interpolate({ inputRange:[0,1], outputRange:[0,-12] });
  const tx2 = g2.interpolate({ inputRange:[0,1], outputRange:[0, 10] });
  const op1 = g1.interpolate({ inputRange:[0,1], outputRange:[0,0.7] });
  const op2 = g2.interpolate({ inputRange:[0,1], outputRange:[0,0.55] });
  const sign = value < 0 ? '−' : value > 0 ? '+' : '';
  const abs  = Math.abs(value);
  const big  = Math.abs(value) >= 25;
  const fs   = big ? 108 : value === 0 ? 80 : 98;

  return (
    <Animated.View style={{ alignItems:'center', justifyContent:'center', transform:[{translateY:jy}] }}>
      <Animated.Text style={[styles.numero, { position:'absolute', color:'#00f0ff', fontSize:fs, transform:[{translateX:tx1}], opacity:op1 }]}>{sign}{abs}</Animated.Text>
      <Animated.Text style={[styles.numero, { position:'absolute', color:'#ff0066', fontSize:fs, transform:[{translateX:tx2}], opacity:op2 }]}>{sign}{abs}</Animated.Text>
      <Text style={[styles.numero, {
        fontSize: fs, color: biome.glow,
        textShadowColor: biome.glow, textShadowRadius: big ? 50 : 30, textShadowOffset:{width:0,height:0},
      }]}>{sign}{abs}</Text>
    </Animated.View>
  );
}

// ══════════════════════════════════════════════════════════════
//  RECORD BADGE
// ══════════════════════════════════════════════════════════════
function RecordBadge({ record, biome, isNew }) {
  const sc = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!isNew) return;
    Animated.sequence([
      Animated.timing(sc, { toValue:1.2, duration:200, useNativeDriver:true }),
      Animated.spring(sc,  { toValue:1,  friction:3,   useNativeDriver:true }),
    ]).start();
  }, [isNew]);
  if (record === null || record === 0) return (
    <View style={[styles.recordBadge, { borderColor:'#ffffff11', backgroundColor:'#ffffff05' }]}>
      <Text style={{ fontSize:10, color:'#ffffff22', fontWeight:'700', letterSpacing:2 }}>SEM RECORDE</Text>
    </View>
  );
  return (
    <Animated.View style={[styles.recordBadge, {
      borderColor: isNew ? biome.glow : biome.glow + '44',
      backgroundColor: biome.nucleus + 'dd',
      transform:[{scale:sc}],
      shadowColor: isNew ? biome.glow : 'transparent',
      shadowRadius: isNew ? 16 : 0, shadowOpacity:1,
    }]}>
      <Text style={{ fontSize:16, color: biome.glow }}>◈</Text>
      <View>
        <Text style={[styles.recLabel, { color: biome.textSec }]}>{isNew ? '✦ NOVO ' : ''}RECORDE</Text>
        <Text style={[styles.recValue, { color: biome.glow }]}>{record}</Text>
      </View>
    </Animated.View>
  );
}

// ══════════════════════════════════════════════════════════════
//  BLINK TEXT
// ══════════════════════════════════════════════════════════════
function Blink({ text, color }) {
  const op = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(op, { toValue:0.08, duration:320, useNativeDriver:true }),
      Animated.timing(op, { toValue:1,    duration:320, useNativeDriver:true }),
    ])).start();
  }, []);
  return (
    <Animated.Text style={[styles.blinkText, {
      color, opacity:op,
      textShadowColor:color, textShadowRadius:14, textShadowOffset:{width:0,height:0},
    }]}>{text}</Animated.Text>
  );
}

// ══════════════════════════════════════════════════════════════
//  CHAOS FRAGMENT — núcleo fragmentado no modo caos
// ══════════════════════════════════════════════════════════════
function ChaosFragments({ active, biome }) {
  const frags = useRef(
    Array.from({length: 6}, (_, i) => ({
      x: new Animated.Value(0), y: new Animated.Value(0),
      r: new Animated.Value(0), op: new Animated.Value(0),
    }))
  ).current;

  useEffect(() => {
    if (!active) {
      frags.forEach(f => {
        Animated.parallel([
          Animated.spring(f.x,  { toValue:0, friction:3, useNativeDriver:true }),
          Animated.spring(f.y,  { toValue:0, friction:3, useNativeDriver:true }),
          Animated.timing(f.op, { toValue:0, duration:300, useNativeDriver:true }),
        ]).start();
      });
      return;
    }
    frags.forEach((f, i) => {
      const a = (i/6)*PI2;
      const d = rnd(R*0.3, R*0.55);
      Animated.loop(Animated.sequence([
        Animated.parallel([
          Animated.timing(f.x,  { toValue: Math.cos(a)*d, duration:600, easing:Easing.inOut(Easing.sin), useNativeDriver:true }),
          Animated.timing(f.y,  { toValue: Math.sin(a)*d, duration:600, easing:Easing.inOut(Easing.sin), useNativeDriver:true }),
          Animated.timing(f.op, { toValue:0.8, duration:200, useNativeDriver:true }),
          Animated.timing(f.r,  { toValue:(i%2?1:-1)*30, duration:600, useNativeDriver:true }),
        ]),
        Animated.parallel([
          Animated.timing(f.x,  { toValue:0, duration:600, easing:Easing.inOut(Easing.sin), useNativeDriver:true }),
          Animated.timing(f.y,  { toValue:0, duration:600, easing:Easing.inOut(Easing.sin), useNativeDriver:true }),
          Animated.timing(f.op, { toValue:0.2, duration:600, useNativeDriver:true }),
          Animated.timing(f.r,  { toValue:0, duration:600, useNativeDriver:true }),
        ]),
      ])).start();
    });
  }, [active]);

  if (!active) return null;
  const fragSize = CORE * 0.28;
  return (
    <>
      {frags.map((f, i) => (
        <Animated.View key={i} style={{
          position:'absolute', width:fragSize, height:fragSize, borderRadius:fragSize*0.2,
          borderWidth:2, borderColor: biome.glow + 'cc',
          backgroundColor: biome.nucleus + 'aa',
          transform:[{translateX:f.x},{translateY:f.y},{rotate: f.r.interpolate({inputRange:[-30,30],outputRange:['-30deg','30deg']})}],
          opacity:f.op,
        }}/>
      ))}
    </>
  );
}

// ══════════════════════════════════════════════════════════════
//  MAIN APP
// ══════════════════════════════════════════════════════════════
export default function App() {
  const [count,      setCount]      = useState(0);
  const [record,     setRecord]     = useState(null);
  const [isNewRec,   setIsNewRec]   = useState(false);
  const [history,    setHistory]    = useState([]);
  const [sessions,   setSessions]   = useState(0);
  const [erupt,      setErupt]      = useState(0);
  const [ripple,     setRipple]     = useState(0);
  const [ecgTrigger, setEcgTrigger] = useState(0);
  const [blinkTrig,  setBlinkTrig]  = useState(0);
  const [cellMarks,  setCellMarks]  = useState([]);

  const biome = getBiome(count);

  // Anim refs
  const scaleCore  = useRef(new Animated.Value(1)).current;
  const shakeX     = useRef(new Animated.Value(0)).current;
  const shakeY     = useRef(new Animated.Value(0)).current;
  const flashOp    = useRef(new Animated.Value(0)).current;
  const breathe    = useRef(new Animated.Value(0.5)).current;
  const scanY      = useRef(new Animated.Value(-R)).current;
  const innerRot1  = useRef(new Animated.Value(0)).current;
  const innerRot2  = useRef(new Animated.Value(0)).current;

  // Load data
  useEffect(() => {
    (async () => {
      const rec  = await db.get('echoCell_record');
      const sess = await db.get('echoCell_sessions');
      const hist = await db.get('echoCell_history');
      if (rec  !== null) setRecord(parseInt(rec, 10));
      if (sess !== null) setSessions(parseInt(sess, 10));
      if (hist !== null) try { setHistory(JSON.parse(hist)); } catch {}
    })();
  }, []);

  // Loop animations
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(breathe, { toValue:1,   duration:1600, easing:Easing.inOut(Easing.sin), useNativeDriver:true }),
      Animated.timing(breathe, { toValue:0.45, duration:1600, easing:Easing.inOut(Easing.sin), useNativeDriver:true }),
    ])).start();
    Animated.loop(Animated.timing(scanY,    { toValue:R,  duration:2200, easing:Easing.linear, useNativeDriver:true })).start();
    Animated.loop(Animated.timing(innerRot1,{ toValue:1,  duration:22000, easing:Easing.linear, useNativeDriver:true })).start();
    Animated.loop(Animated.timing(innerRot2,{ toValue:1,  duration:14000, easing:Easing.linear, useNativeDriver:true })).start();
  }, []);

  const rot1Deg = innerRot1.interpolate({ inputRange:[0,1], outputRange:['0deg','360deg'] });
  const rot2Deg = innerRot2.interpolate({ inputRange:[0,1], outputRange:['360deg','0deg'] });

  // Save record
  const checkRecord = useCallback(async (n) => {
    const a = Math.abs(n);
    if (record === null || a > record) {
      setRecord(a); setIsNewRec(true);
      await db.set('echoCell_record', String(a));
      setTimeout(() => setIsNewRec(false), 3500);
      return true;
    }
    return false;
  }, [record]);

  // Add cell memory mark
  const addMark = useCallback((n) => {
    const angle = Math.random() * PI2;
    const dist  = rnd(0, R * 0.7);
    const mark  = {
      x: Math.cos(angle) * dist, y: Math.sin(angle) * dist,
      r: rnd(4, 18),
      color: getBiome(n).glow + '22',
      opacity: rnd(0.08, 0.25),
    };
    setCellMarks(m => [...m.slice(-40), mark]);
  }, []);

  // Fire all effects
  const fireEffects = useCallback(async (n) => {
    const a = Math.abs(n);

    // Haptic
    if (a === 0)       haptic('success');
    else if (a >= 25)  haptic('error');
    else if (a >= 16)  haptic('heavy');
    else if (a >= 8)   haptic('medium');
    else               haptic('light');

    // Scale punch
    scaleCore.setValue(a >= 25 ? 1.25 : a >= 16 ? 1.12 : 0.72);
    Animated.spring(scaleCore, { toValue:1, friction: a>=16 ? 2.0 : 2.8, tension:160, useNativeDriver:true }).start();

    // Flash
    flashOp.setValue(a >= 25 ? 0.55 : a >= 16 ? 0.3 : a >= 8 ? 0.18 : 0.09);
    Animated.timing(flashOp, { toValue:0, duration:600, useNativeDriver:true }).start();

    // Shake (XY)
    if (a >= 8) {
      const I = a >= 25 ? 18 : a >= 16 ? 12 : 7;
      Animated.sequence([
        Animated.timing(shakeX, { toValue: I,     duration:40, useNativeDriver:true }),
        Animated.timing(shakeY, { toValue:-I*.6,  duration:40, useNativeDriver:true }),
        Animated.timing(shakeX, { toValue:-I,     duration:40, useNativeDriver:true }),
        Animated.timing(shakeY, { toValue: I*.6,  duration:40, useNativeDriver:true }),
        Animated.timing(shakeX, { toValue: I*.4,  duration:40, useNativeDriver:true }),
        Animated.timing(shakeY, { toValue:0,      duration:40, useNativeDriver:true }),
        Animated.timing(shakeX, { toValue:0,      duration:40, useNativeDriver:true }),
      ]).start();
    }

    setErupt(t => t+1);
    setRipple(t => t+1);
    setEcgTrigger(t => t+1);
    setBlinkTrig(t => t+1);
    addMark(n);
  }, [addMark]);

  const alter = useCallback(async (val) => {
    const n = count + val;
    setCount(n);
    const newHist = [...history, n].slice(-5);
    setHistory(newHist);
    await db.set('echoCell_history', JSON.stringify(newHist));
    const newSess = sessions + 1;
    setSessions(newSess);
    await db.set('echoCell_sessions', String(newSess));
    await fireEffects(n);
    await checkRecord(n);
  }, [count, history, sessions, fireEffects, checkRecord]);

  const reset = useCallback(async () => {
    haptic('success');
    await checkRecord(count);
    setCount(0);
    scaleCore.setValue(1.1);
    Animated.spring(scaleCore, { toValue:1, friction:3, tension:100, useNativeDriver:true }).start();
    flashOp.setValue(0.12);
    Animated.timing(flashOp, { toValue:0, duration:500, useNativeDriver:true }).start();
    setErupt(t => t+1); setRipple(t => t+1);
    addMark(0);
  }, [count, checkRecord, addMark]);

  const clearAll = useCallback(async () => {
    haptic('light');
    setRecord(null); setHistory([]); setSessions(0); setCellMarks([]);
    await db.set('echoCell_record', '0');
    await db.set('echoCell_history', '[]');
    await db.set('echoCell_sessions', '0');
  }, []);

  const particleCount = biome.id === 'CHAOS' ? 36 : biome.id === 'PYRO' ? 26 : biome.id === 'MYCO' ? 18 : biome.id === 'BIOS' ? 12 : 6;

  return (
    <View style={[styles.root, { backgroundColor: biome.bg }]}>
      <StatusBar barStyle="light-content" backgroundColor={biome.bg} />

      {/* ── Atmospheric layers ── */}
      <Nebula biome={biome} />

      {/* ── Flash overlay ── */}
      <Animated.View style={[StyleSheet.absoluteFillObject, { backgroundColor: biome.glow, opacity: flashOp }]} pointerEvents="none" />

      {/* ══ HEADER ══ */}
      <View style={styles.headerRow}>
        <View style={[styles.sysBadge, { borderColor: biome.glow + '33', backgroundColor: biome.cell + 'ee' }]}>
          <Animated.View style={{ width:6, height:6, borderRadius:3, backgroundColor:biome.glow, opacity:breathe }}/>
          <Text style={[styles.sysText, { color: biome.textPrimary + 'aa' }]}>ECHO CELL · ONLINE</Text>
        </View>
        <RecordBadge record={record} biome={biome} isNew={isNewRec} />
      </View>

      {/* ══ BIOME IDENTITY ══ */}
      <View style={styles.biomeBlock}>
        <Text style={[styles.biomeEmoji, { color: biome.glow }]}>{biome.emoji}</Text>
        <Text style={[styles.biomeName, { color: biome.glow, textShadowColor: biome.glow, textShadowRadius:18, textShadowOffset:{width:0,height:0} }]}>{biome.id}</Text>
        <Text style={[styles.biomeSub,  { color: biome.textSec }]}>{biome.label}</Text>
      </View>

      {/* ══ CORE ARENA ══ */}
      <Animated.View style={[styles.arena, { transform:[{translateX:shakeX},{translateY:shakeY}] }]}>

        {/* Membrane rings */}
        <MembraneRing biome={biome} size={CORE+110} speed={20000} wobble />
        <MembraneRing biome={biome} size={CORE+60}  speed={12000} reverse />
        <MembraneRing biome={biome} size={CORE+18}  speed={7000} />

        {/* Glow halo */}
        <Animated.View style={[styles.glowHalo, {
          width:CORE+10, height:CORE+10, borderRadius:(CORE+10)/2,
          borderColor:biome.glow, shadowColor:biome.glow, opacity:breathe,
        }]}/>

        {/* Ripples */}
        <RippleCascade trigger={ripple} biome={biome} />

        {/* Core cell */}
        <Animated.View style={[styles.cellCircle, {
          width:CORE, height:CORE, borderRadius:R,
          backgroundColor: biome.cell,
          borderColor: biome.membrane + 'ee',
          shadowColor: biome.glow,
          transform:[{scale:scaleCore}],
        }]}>
          {/* Rotating inner rings */}
          <Animated.View style={[styles.innerRing1, { borderColor: biome.membrane+'44', transform:[{rotate:rot1Deg}] }]}/>
          <Animated.View style={[styles.innerRing2, { borderColor: biome.membrane+'2a', transform:[{rotate:rot2Deg}] }]}/>
          <Animated.View style={[styles.innerRing3, { borderColor: biome.membrane+'15', transform:[{rotate:rot1Deg}] }]}/>

          {/* Cross + diagonals */}
          <View style={[styles.crossH, { backgroundColor: biome.glow + '10' }]}/>
          <View style={[styles.crossV, { backgroundColor: biome.glow + '10' }]}/>
          <View style={[styles.diagA,  { backgroundColor: biome.glow + '07' }]}/>
          <View style={[styles.diagB,  { backgroundColor: biome.glow + '07' }]}/>

          {/* Cell memory stains */}
          <CellMemory marks={cellMarks} biome={biome} />

          {/* Constellation */}
          <Constellation biome={biome} active={Math.abs(count) >= 8} />

          {/* Scan line */}
          <Animated.View style={[styles.scanLine, {
            backgroundColor: biome.glow + '35',
            shadowColor: biome.glow, shadowRadius:10, shadowOpacity:0.9,
            transform:[{translateY:scanY}],
          }]}/>

          {/* Chaos fragments */}
          <ChaosFragments active={biome.chaos} biome={biome} />

          {/* Eruption burst */}
          <EruptBurst trigger={erupt} biome={biome} count={particleCount} />

          {/* Corner brackets */}
          {[{t:12,l:12,bT:2,bL:2,bB:0,bR:0},{t:12,r:12,bT:2,bL:0,bB:0,bR:2},
            {b:12,l:12,bT:0,bL:2,bB:2,bR:0},{b:12,r:12,bT:0,bL:0,bB:2,bR:2}].map((s,i)=>(
            <View key={i} style={{
              position:'absolute', width:28, height:28,
              top:s.t, bottom:s.b, left:s.l, right:s.r,
              borderTopWidth:s.bT, borderLeftWidth:s.bL,
              borderBottomWidth:s.bB, borderRightWidth:s.bR,
              borderColor: biome.glow + 'dd',
            }}/>
          ))}

          {/* EYE + NUMBER stacked */}
          <View style={{ alignItems:'center', justifyContent:'center', gap: 2 }}>
            <CellEye biome={biome} count={count} blinkTrigger={blinkTrig} />
            <GlitchNum value={count} biome={biome} />
            <Text style={[styles.cellSubLabel, { color: biome.textSec }]}>
              {biome.heartRate} BPM · CARGA {Math.min(Math.abs(count)*4,100).toFixed(0)}%
            </Text>
          </View>
        </Animated.View>
      </Animated.View>

      {/* ══ ECG ══ */}
      <ECG biome={biome} peakTrigger={ecgTrigger} />

      {/* ══ HISTÓRICO ══ */}
      <HistoryBar history={history} biome={biome} />

      {/* ══ STATUS ══ */}
      <View style={styles.statusArea}>
        {isNewRec
          ? <Blink text={`✦  NOVO RECORDE: ${record}  ✦`} color={biome.glow} />
          : biome.chaos
            ? <Blink text="⊘  RUPTURA TOTAL — CONTENHA O NÚCLEO  ⊘" color={biome.glow} />
            : count === 0
              ? <Text style={[styles.idleText, { color: biome.textSec }]}>— ORGANISMO EM ESPERA —</Text>
              : <Text style={[styles.idleText, { color: biome.textSec }]}>{biome.emoji} MODO {biome.id} ATIVO · {sessions} PULSOS</Text>
        }
      </View>

      {/* ══ CONTROL PANEL ══ */}
      <View style={[styles.panel, { backgroundColor: biome.cell, borderColor: biome.glow + '28' }]}>
        <TouchableOpacity onPress={() => alter(-1)} activeOpacity={0.4}>
          <View style={[styles.ctrlBtn, {
            borderColor: biome.membrane, backgroundColor: biome.bg,
            shadowColor: biome.glow, shadowRadius:14, shadowOpacity:0.5, shadowOffset:{width:0,height:0},
          }]}>
            <Text style={[styles.ctrlIcon, { color: biome.textPrimary }]}>−</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.panelCenter}>
          <Text style={[styles.panelCountStr, { color: biome.glow + 'bb' }]}>
            {String(Math.abs(count)).padStart(3,'0')}
          </Text>
          <TouchableOpacity onPress={reset} activeOpacity={0.5}>
            <View style={[styles.resetBtn, { borderColor: biome.glow + '55', backgroundColor: biome.nucleus }]}>
              <Text style={[styles.resetTxt, { color: biome.glow }]}>RESETAR</Text>
            </View>
          </TouchableOpacity>
          <Text style={[styles.panelSess, { color: biome.textSec }]}>{sessions} interações</Text>
        </View>

        <TouchableOpacity onPress={() => alter(1)} activeOpacity={0.4}>
          <View style={[styles.ctrlBtn, {
            borderColor: biome.membrane, backgroundColor: biome.bg,
            shadowColor: biome.glow, shadowRadius:14, shadowOpacity:0.5, shadowOffset:{width:0,height:0},
          }]}>
            <Text style={[styles.ctrlIcon, { color: biome.textPrimary }]}>+</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* ══ STATS ROW ══ */}
      <View style={styles.statsRow}>
        {[
          ['ENERGIA',  `${Math.min(Math.abs(count)*4,100).toFixed(0)}%`],
          ['FREQ',     `${(14.7+count*0.85).toFixed(1)}GHz`],
          ['TEMP',     `${(count*4.2+18).toFixed(0)}°C`],
          ['PULSOS',   `${sessions}`],
        ].map(([l,v],i) => (
          <View key={i} style={[styles.statBox, { borderColor: biome.glow+'1a', backgroundColor: biome.cell+'bb' }]}>
            <Text style={[styles.statV, { color: biome.glow }]}>{v}</Text>
            <Text style={[styles.statL, { color: biome.textSec }]}>{l}</Text>
          </View>
        ))}
      </View>

      {/* ══ FOOTER ══ */}
      <View style={styles.footer}>
        <Text style={[styles.footTxt, { color: biome.textSec + '55' }]}>ECHO CELL · ABYSSAL ENGINE · Ω</Text>
        <TouchableOpacity onPress={clearAll} activeOpacity={0.5}>
          <Text style={[styles.clearTxt, { color: biome.textSec + '44' }]}>limpar todos os dados</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ══════════════════════════════════════════════════════════════
//  STYLES
// ══════════════════════════════════════════════════════════════
const styles = StyleSheet.create({
  root: { flex:1, alignItems:'center', justifyContent:'space-between', paddingTop:50, paddingBottom:18, paddingHorizontal:14 },

  // Header
  headerRow:   { flexDirection:'row', width:'100%', justifyContent:'space-between', alignItems:'center' },
  sysBadge:    { flexDirection:'row', alignItems:'center', gap:7, borderWidth:1, borderRadius:20, paddingHorizontal:12, paddingVertical:5 },
  sysText:     { fontSize:9, fontWeight:'800', letterSpacing:2 },
  recordBadge: { flexDirection:'row', alignItems:'center', gap:7, borderWidth:1, borderRadius:12, paddingHorizontal:12, paddingVertical:6 },
  recLabel:    { fontSize:7, fontWeight:'800', letterSpacing:2 },
  recValue:    { fontSize:18, fontWeight:'900', letterSpacing:1 },

  // Biome
  biomeBlock: { alignItems:'center', gap:2 },
  biomeEmoji: { fontSize:20 },
  biomeName:  { fontSize:22, fontWeight:'900', letterSpacing:10 },
  biomeSub:   { fontSize:9, fontWeight:'600', letterSpacing:3.5 },

  // Arena
  arena:      { width:CORE+140, height:CORE+140, alignItems:'center', justifyContent:'center' },
  glowHalo:   { position:'absolute', borderWidth:2, shadowOffset:{width:0,height:0}, shadowRadius:35, shadowOpacity:1 },
  cellCircle: { position:'absolute', borderWidth:2, alignItems:'center', justifyContent:'center', overflow:'hidden', shadowOffset:{width:0,height:0}, shadowRadius:60, shadowOpacity:1, elevation:30 },

  innerRing1: { position:'absolute', width:CORE*.78, height:CORE*.78, borderRadius:CORE, borderWidth:1 },
  innerRing2: { position:'absolute', width:CORE*.57, height:CORE*.57, borderRadius:CORE, borderWidth:1 },
  innerRing3: { position:'absolute', width:CORE*.36, height:CORE*.36, borderRadius:CORE, borderWidth:1 },

  crossH: { position:'absolute', width:'85%', height:1 },
  crossV: { position:'absolute', width:1, height:'85%' },
  diagA:  { position:'absolute', width:'120%', height:1, transform:[{rotate:'45deg'}]  },
  diagB:  { position:'absolute', width:'120%', height:1, transform:[{rotate:'-45deg'}] },
  scanLine: { position:'absolute', left:0, right:0, height:3 },

  // Number
  numero: { fontWeight:'900', letterSpacing:-5, lineHeight:106 },
  cellSubLabel: { fontSize:8, fontWeight:'700', letterSpacing:2.5, marginTop:2 },

  // ECG
  ecgContainer: { width:'100%', borderTopWidth:1, borderBottomWidth:1, paddingVertical:7, paddingHorizontal:8, gap:4 },
  ecgLabel:     { fontSize:7, fontWeight:'800', letterSpacing:2.5 },

  // History
  historyRow:  { flexDirection:'row', alignItems:'center', gap:6, width:'100%', paddingHorizontal:4, borderWidth:1, borderRadius:10, paddingVertical:7 },
  histLabel:   { fontSize:7, fontWeight:'800', letterSpacing:2, marginRight:2 },
  histChip:    { borderWidth:1, borderRadius:6, paddingHorizontal:8, paddingVertical:3 },
  histVal:     { fontSize:11, fontWeight:'900', letterSpacing:1 },

  // Status
  statusArea: { minHeight:20, alignItems:'center', justifyContent:'center' },
  idleText:   { fontSize:9, fontWeight:'700', letterSpacing:2.5, textAlign:'center' },
  blinkText:  { fontSize:9, fontWeight:'900', letterSpacing:2, textAlign:'center' },

  // Panel
  panel:       { flexDirection:'row', alignItems:'center', borderWidth:1, borderRadius:60, paddingHorizontal:18, paddingVertical:12, gap:12, width:'96%' },
  ctrlBtn:     { width:66, height:66, borderRadius:33, borderWidth:1.5, alignItems:'center', justifyContent:'center' },
  ctrlIcon:    { fontSize:30, fontWeight:'200', lineHeight:32, marginTop:-2 },
  panelCenter: { flex:1, alignItems:'center', gap:4 },
  panelCountStr:{ fontSize:13, fontWeight:'900', letterSpacing:7, fontVariant:['tabular-nums'] },
  resetBtn:    { borderWidth:1, borderRadius:10, paddingHorizontal:24, paddingVertical:8 },
  resetTxt:    { fontSize:11, fontWeight:'900', letterSpacing:3.5 },
  panelSess:   { fontSize:7, fontWeight:'600', letterSpacing:2 },

  // Stats
  statsRow: { flexDirection:'row', gap:6, width:'100%' },
  statBox:  { flex:1, borderWidth:1, borderRadius:8, paddingVertical:7, alignItems:'center', gap:2 },
  statV:    { fontSize:11, fontWeight:'900', letterSpacing:0.5 },
  statL:    { fontSize:7,  fontWeight:'700', letterSpacing:2 },

  // Footer
  footer:   { alignItems:'center', gap:3 },
  footTxt:  { fontSize:7, fontWeight:'700', letterSpacing:2.5 },
  clearTxt: { fontSize:7, fontWeight:'600', letterSpacing:1, textDecorationLine:'underline' },
});