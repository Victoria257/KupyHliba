import { registerPlugin } from '@capacitor/core';
import { WidgetSettings } from './types';

export interface NativeGoogleAuthPlugin {
  signIn(options: { serverClientId: string }): Promise<{
    idToken: string;
    email?: string | null;
    displayName?: string | null;
  }>;
  signOut(): Promise<void>;
}

export const NativeGoogleAuth =
  registerPlugin<NativeGoogleAuthPlugin>('NativeGoogleAuth');

export interface WidgetBridgePlugin {
  syncWidgetData(options: {
    activeListId: string;
    lists: Array<{ id: string; title: string }>;
    items: Array<{
      id: string;
      listId: string;
      name: string;
      quantity: string;
      completed: boolean;
      categoryKey?: string;
      categoryLabel?: string;
      categoryColor: string;
      categoryOrder?: number;
      updatedAt?: number;
      inSub?: boolean;
    }>;
    categories?: Array<{
      key: string;
      label?: string;
      color: string;
      order: number;
    }>;
    authConfig?: {
      apiKey: string;
      projectId: string;
      databaseId: string;
      refreshToken: string;
      uid: string;
      idToken?: string;
      idTokenExpiresAt?: number;
    } | null;
    authOnly?: boolean;
  }): Promise<void>;
  updateWidgetSettings(options: WidgetSettings): Promise<void>;
  getWidgetSettings(): Promise<WidgetSettings>;
  consumePendingToggles(): Promise<{
    toggles: Array<{
      id: string;
      listId?: string;
      inSub?: boolean;
      completed: boolean;
      updatedAt: number;
      syncedToCloud?: boolean;
    }>;
    openAddProduct?: boolean;
    openWidgetSettings?: boolean;
  }>;
  ackPendingToggles(options: {
    acks: Array<{ id: string; updatedAt: number }>;
  }): Promise<void>;
  shareText(options: { title?: string; text: string }): Promise<void>;
}

export const WidgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge');
