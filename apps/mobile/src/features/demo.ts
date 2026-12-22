import { isRunningInExpoGo } from 'expo';

export const demo = __DEV__ && isRunningInExpoGo();
