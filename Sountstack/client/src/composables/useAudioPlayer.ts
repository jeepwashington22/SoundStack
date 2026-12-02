import { onBeforeUnmount, onMounted, type Ref } from 'vue';
import { usePlayerStore } from '@/stores/playerStore';

export function useAudioPlayer(element: Ref<HTMLAudioElement | null>) {
  const player = usePlayerStore();
  onMounted(() => player.attachAudio(element.value));
  onBeforeUnmount(() => player.attachAudio(null));
  return player;
}
