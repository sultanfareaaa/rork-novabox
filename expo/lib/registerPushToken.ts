import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { supabase } from './supabaseClient';

type DebugStep =
  | 'start'
  | 'permissions-existing'
  | 'permissions-requested'
  | 'token-obtained'
  | 'token-saved'
  | 'exception';

async function logPushDebug(
  userId: string | null | undefined,
  step: DebugStep,
  info?: string | null
) {
  try {
    await supabase.from('push_debug_logs').insert({
      user_id: userId ?? null,
      step,
      info: info ?? null,
    });
  } catch (e) {
    console.log('push_debug_logs insert failed', e);
  }
}

export async function registerPushToken(userId: string | null | undefined) {
  try {
    await logPushDebug(userId, 'start', Device.isDevice ? `${Platform.OS}` : 'not-device');

    if (!userId) {
      await logPushDebug(null, 'exception', 'no-user-id');
      return;
    }

    if (!Device.isDevice) {
      await logPushDebug(userId, 'exception', 'not-physical-device');
      return;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    await logPushDebug(userId, 'permissions-existing', existingStatus);

    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
      await logPushDebug(userId, 'permissions-requested', status);
    }

    if (finalStatus !== 'granted') {
      await logPushDebug(userId, 'exception', 'permissions-denied');
      return;
    }

    const tokenResponse = await Notifications.getExpoPushTokenAsync({
      projectId: '4c9932e4-cd52-404a-83de-281bbeb51d44',
    });

    const expoPushToken = tokenResponse.data;
    await logPushDebug(userId, 'token-obtained', expoPushToken ?? 'no-token');

    if (!expoPushToken) {
      await logPushDebug(userId, 'exception', 'empty-token');
      return;
    }

    const deviceDescription =
      `${Platform.OS} ${Device.modelName ?? ''}`.trim() || null;

    const { error } = await supabase
      .from('push_tokens')
      .upsert(
        {
          user_id: userId,
          expo_push_token: expoPushToken,
          device: deviceDescription,
        },
        { onConflict: 'user_id' }
      );

    if (error) {
      await logPushDebug(userId, 'exception', `supabase-error: ${error.message}`);
      console.error('Error saving push token to Supabase:', error);
    } else {
      await logPushDebug(userId, 'token-saved', 'ok');
      console.log('Push token registered successfully.');
    }
  } catch (err: any) {
    await logPushDebug(userId, 'exception', err?.message ?? String(err));
    console.error('Error registering push token:', err);
  }
}
