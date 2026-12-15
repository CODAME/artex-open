# ARTEX Procedural Flower for sndstation

This viewer runs the open ARTEX Procedural Flower GLSL asset as a native app
on Debian-based sndstation systems. It renders through Mesa EGL and uses
SDL2 to display the result. The shader and app run locally without a browser,
media input, or the private ARTEX runtime.

## Build and install

On Debian trixie ARM64, install the build tools and development libraries,
then build the app and its sndstation manifest into a Debian package.

```sh
sudo apt install build-essential pkg-config libegl-dev libgles-dev libsdl2-dev libegl-mesa0
cd ports/sndstation
make test
make package
sudo apt install ./build/artex-sndstation_0.1.0_arm64.deb
```

Restart the launcher or rescan its app list and open **ARTEX · Procedural
Flower**. The package installs the shader alongside the binary. Each exit
returns to the sndstation launcher when started in a sndstation session.

## Controls

| Action | Go headset | Keyboard | SDL-mapped gamepad |
| --- | --- | --- | --- |
| Open the bloom further | Volume + | Up | D-pad up |
| Close the bloom | Volume − | Down | D-pad down |
| Pause or resume the animation | — | Enter or Space | A |
| Return to the launcher | Power | Escape or Backspace | B or Back |

## Display modes

By default the viewer draws an 800×600 frame. The current standalone Pacific
presenter mirrors that frame into both lenses. The launcher's ordinary USB
tether app capture uses the same single-frame layout.

Use `./build/artex-viewer --stereo` to preview a side-by-side 800×300 canvas
with a 400×300 view per eye. The two views give the artwork plane horizontal
disparity relative to its frame. This mode requires a display path that routes
the two views independently. The current Pacific tether sender supports
stereo for its own diagnostic pattern and captures ordinary applications
in single-frame mode. The viewer has no head tracking.

The smoke tests compile the same ARTEX shader and verify nonuniform output
in both modes, including different left and right views in stereo.
