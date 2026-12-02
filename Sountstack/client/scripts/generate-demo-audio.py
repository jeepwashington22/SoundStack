import math
import os
import struct
import wave

SAMPLE_RATE = 22050
TRACKS = [
    ("afterglow", 60, "major", 80),
    ("slow-motion", 57, "minor", 72),
    ("city-lights", 62, "minor", 100),
    ("pahinga", 55, "major", 76),
    ("cloud-nine", 64, "major", 92),
]
SCALES = {
    "major": [0, 2, 4, 5, 7, 9, 11],
    "minor": [0, 2, 3, 5, 7, 8, 10],
}
PROGRESSIONS = {
    "major": [0, 4, 5, 3],
    "minor": [0, 5, 3, 6],
}
MELODY = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 5, 4, 3, 2, 1, 2]


def frequency(note):
    return 440 * (2 ** ((note - 69) / 12))


def make_track(name, root, mode, tempo):
    beat_seconds = 60 / tempo
    bar_seconds = beat_seconds * 4
    duration = bar_seconds * 8
    frame_count = round(duration * SAMPLE_RATE)
    scale = SCALES[mode]
    progression = PROGRESSIONS[mode]
    samples = bytearray()

    for frame in range(frame_count):
        time = frame / SAMPLE_RATE
        bar_index = int(time / bar_seconds)
        bar_position = time - bar_index * bar_seconds
        chord_degree = progression[bar_index % len(progression)]
        chord_notes = [
            root + scale[chord_degree % 7] + (12 if chord_degree >= 7 else 0),
            root + scale[(chord_degree + 2) % 7] + (12 if chord_degree + 2 >= 7 else 0),
            root + scale[(chord_degree + 4) % 7] + (12 if chord_degree + 4 >= 7 else 0),
        ]
        pad_fade = min(1.0, bar_position / 0.35, (bar_seconds - bar_position) / 0.4)
        pad = sum(
            (math.sin(2 * math.pi * frequency(note) * time) * 0.075
             + math.sin(2 * math.pi * frequency(note + 12) * time) * 0.012)
            for note in chord_notes
        ) * max(0.0, pad_fade)

        beat_index = int(time / beat_seconds)
        beat_position = time - beat_index * beat_seconds
        bass_fade = max(0.0, 1 - beat_position / (beat_seconds * 0.6))
        bass_note = root - 12 + scale[chord_degree % 7]
        bass = math.sin(2 * math.pi * frequency(bass_note) * time) * 0.12 * bass_fade

        melody_step = int(time / (beat_seconds / 2))
        melody_position = time - melody_step * (beat_seconds / 2)
        melody_note = root + 12 + scale[MELODY[melody_step % len(MELODY)]]
        melody_fade = min(
            1.0,
            melody_position / 0.025,
            max(0.0, (beat_seconds / 2 - melody_position) / 0.11),
        )
        melody = (
            math.sin(2 * math.pi * frequency(melody_note) * time)
            + math.sin(2 * math.pi * frequency(melody_note + 12) * time) * 0.18
        ) * 0.13 * max(0.0, melody_fade)

        value = max(-0.95, min(0.95, (pad + bass + melody) * 1.35))
        samples.extend(struct.pack("<h", round(value * 32767)))

    output_dir = os.path.join(os.path.dirname(__file__), "..", "public", "audio")
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, f"{name}.wav")
    with wave.open(output_path, "wb") as audio_file:
        audio_file.setnchannels(1)
        audio_file.setsampwidth(2)
        audio_file.setframerate(SAMPLE_RATE)
        audio_file.writeframes(samples)
    print(f"Generated {output_path}")


if __name__ == "__main__":
    for track in TRACKS:
        make_track(*track)
