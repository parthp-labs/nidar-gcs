/**
 * useWebSocket — bridges wsClient singleton ↔ Zustand store.
 *
 * Two separate effects:
 *   1. Register message/state callbacks ONCE on mount (always, regardless of mode).
 *      Uses storeRef so the closures always see the latest store actions.
 *   2. Connect/disconnect whenever config.source or config.wsUrl changes.
 */

import React, { useEffect, useRef } from 'react';
import * as wsClient from '../services/wsClient.js';
import useGcsStore from './useGcsStore.js';

export default function useWebSocket() {
  const store = useGcsStore();
  const storeRef = useRef(store);
  storeRef.current = store; // always up-to-date, no stale closure

  // ── Effect 1: Register callbacks ONCE — independent of mode ────────────────
  // These handlers live for the lifetime of the app.
  // Using storeRef means they always call the current store actions
  // even if config changes after mount.
  useEffect(() => {
    wsClient.setOnMessage((msg) => {
      const st = storeRef.current;
      if (!msg || typeof msg !== 'object') return;

      switch (msg.type) {
        case 'telemetry':
          st.applyTelemetry(msg);
          break;
        case 'pose':
          st.applyPose(msg);
          break;
        case 'map':
          st.applyMap(msg);
          break;
        case 'detections':
          st.applyDetections(msg);
          break;
        case 'survivor':
          st.applySurvivor(msg);
          break;
        case 'mission':
          handleMission(msg, st);
          break;
        case 'alert':
          if (typeof msg.key === 'string') {
            st.setAlert(msg.key, msg.level ?? 'warn', String(msg.text ?? ''));
          }
          break;
        case 'ack':
          handleAck(msg, st);
          break;
        default:
          st.addLog(`Unknown message type: ${msg.type}`, 'WARN');
      }
    });

    wsClient.setOnState((wsState, targetUrl) => {
      const st = storeRef.current;
      const wsUrl = targetUrl || storeRef.current.config.wsUrl;
      st.setWsState(wsState);

      if (wsState === 'open') {
        st.addLog(`Connected to ${wsUrl}`);
        st.setAlert('comms', 'ok',   'CONNECTED');
        st.setAlert('ready', 'warn', 'LINK OK · AWAITING STATE');
        st.showToast('WebSocket connected');
      } else if (wsState === 'closed') {
        st.addLog(`Link closed (${wsUrl})`, 'WARN');
        st.setAlert('comms', 'warn', 'LINK LOST');
        const { mission } = storeRef.current;
        if (mission.state === 'ACTIVE') {
          st.setMissionState({
            stateTitle:  'Communication link lost.',
            stateHelper: 'Mission state unknown.',
          });
        }
      } else if (wsState === 'error') {
        st.addLog(`WebSocket error connecting to ${wsUrl}`, 'ERROR');
        st.setAlert('comms', 'crit', 'WS ERROR');
      }
    });

    // Cleanup only on unmount (full app teardown)
    return () => {
      wsClient.setOnMessage(null);
      wsClient.setOnState(null);
      wsClient.disconnect();
    };
  }, []); // ← intentionally empty: register once, never re-register

  // ── Effect 2: Connect / disconnect when source or URL changes ──────────────
  // This runs on mount AND whenever the user switches SIM ↔ LIVE or edits the URL.
  useEffect(() => {
    if (store.config.source === 'ws') {
      wsClient.connect(store.config.wsUrl);
    } else {
      wsClient.disconnect();
    }
  }, [store.config.source, store.config.wsUrl]);
}

// ── Mission state handler ─────────────────────────────────────────────────────
function handleMission(msg, st) {
  if (msg.state === 'ACTIVE') {
    st.setMissionState({
      state:       'ACTIVE',
      stage:       msg.stage ?? 1,
      stateTitle:  'Mission running.',
      stateHelper: 'State reported by vehicle backend.',
    });
    st.setAlert('mission', 'ok', 'ACTIVE');
    st.addLog('Mission active (backend)');
  } else if (msg.state === 'READY') {
    st.setMissionState({
      state:       'READY',
      stage:       msg.stage ?? 1,
      stateTitle:  'Ready for mission.',
      stateHelper: 'Waiting for operator start.',
    });
    st.setAlert('mission', 'idle', 'READY');
    st.addLog('Mission reset to ready');
  } else if (msg.state === 'COMPLETE') {
    st.setMissionState({
      state:       'COMPLETE',
      stateTitle:  'Mission completed.',
      stateHelper: 'Reported by backend.',
    });
    st.setAlert('mission', 'ok',  'COMPLETE');
    st.setAlert('ready',   'ok',  'MISSION COMPLETED');
    st.addLog('Mission completed.');
    st.showToast('Mission completed.');
  } else if (msg.state === 'FAILED') {
    st.setMissionState({
      state:       'FAILED',
      stateTitle:  msg.text ?? 'Mission failed.',
      stateHelper: 'Reported by backend.',
    });
    st.setAlert('mission', 'crit', 'FAILED');
    st.addLog('Mission failed', 'ERROR');
    st.showToast('Mission failed.');
  } else if (msg.state === 'ABORTED') {
    st.setMissionState({
      state:       'ABORTED',
      stateTitle:  'Abort confirmed.',
      stateHelper: 'Confirmed by vehicle backend.',
    });
    st.setAlert('abort',   'crit', 'CONFIRMED');
    st.setAlert('mission', 'crit', 'ABORTED');
    st.addLog('Abort confirmed', 'WARN');
    st.showToast('Abort confirmed by vehicle.');
  }
}

// ── Ack handler ───────────────────────────────────────────────────────────────
function handleAck(msg, st) {
  if (msg.cmd === 'abort' && msg.ok) {
    handleMission({ type: 'mission', state: 'ABORTED' }, st);
  } else if (msg.ok === false) {
    st.addLog(`Command ${msg.cmd} rejected`, 'ERROR');
    st.showToast(`Command rejected: ${msg.cmd}`);
  } else if (msg.ok === true) {
    st.addLog(`Command ACK: ${msg.cmd}`, 'INFO');
  }
}
