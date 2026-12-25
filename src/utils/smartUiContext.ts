import { AppTab } from '../types';

export interface SmartUiErrorInfo {
  source: string;
  message: string;
  timestamp: number;
}

export interface SmartUiWizardStepInfo {
  mode?: 'express' | 'wizard';
  stepNumber?: number;
  label?: string;
}

export interface SmartUiContextSnapshot {
  activeTab: AppTab;
  openScreen: string;
  wizardStep?: SmartUiWizardStepInfo | null;
  lastError?: SmartUiErrorInfo | null;
}

const ERROR_TTL_MS = 5 * 60 * 1000; // Keep recent errors relevant for 5 minutes

let state: SmartUiContextSnapshot = {
  activeTab: 'dashboard',
  openScreen: 'dashboard',
  wizardStep: null,
  lastError: null,
};

const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore subscriber failure
    }
  });
}

export function subscribeSmartUiContext(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSmartUiContextSnapshot(): SmartUiContextSnapshot {
  if (
    state.lastError &&
    Date.now() - state.lastError.timestamp > ERROR_TTL_MS
  ) {
    state = { ...state, lastError: null };
  }
  return state;
}

export function setSmartUiActiveTab(activeTab: AppTab): void {
  if (state.activeTab === activeTab && state.openScreen === activeTab) return;
  state = {
    ...state,
    activeTab,
    openScreen: activeTab,
  };
  notifyListeners();
}

export function reportSmartUiScreen(
  openScreen: string,
  wizardStep?: SmartUiWizardStepInfo | null
): void {
  const prevStepKey = state.wizardStep
    ? `${state.wizardStep.mode}:${state.wizardStep.stepNumber}:${state.wizardStep.label}`
    : '';
  const nextStepKey = wizardStep
    ? `${wizardStep.mode}:${wizardStep.stepNumber}:${wizardStep.label}`
    : '';

  if (state.openScreen === openScreen && prevStepKey === nextStepKey) return;

  state = {
    ...state,
    openScreen,
    wizardStep: wizardStep ?? null,
  };
  notifyListeners();
}

export function reportSmartUiError(source: string, message: string): void {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) return;
  state = {
    ...state,
    lastError: {
      source: String(source || 'app').trim(),
      message: cleanMsg.slice(0, 260),
      timestamp: Date.now(),
    },
  };
  notifyListeners();
}

export function clearSmartUiError(source?: string): void {
  if (!state.lastError) return;
  if (source && state.lastError.source !== source) return;
  state = {
    ...state,
    lastError: null,
  };
  notifyListeners();
}
