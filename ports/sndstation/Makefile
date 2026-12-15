CC ?= cc
CFLAGS ?= -O2
CFLAGS += -std=c11 -Wall -Wextra -Wpedantic
CPPFLAGS += $(shell pkg-config --cflags sdl2 egl glesv2)
LDLIBS += $(shell pkg-config --libs sdl2 egl glesv2)

APP := build/artex-viewer
SHADER := ../../packages/artex-shaders/src/shaders/Flower\ SDF\ ARTEX.glsl
STAGE := build/package
VERSION := 0.1.0

.PHONY: all clean test package
all: $(APP) build/flower.frag

build:
	mkdir -p $@

$(APP): viewer.c | build
	$(CC) $(CPPFLAGS) $(CFLAGS) $(LDFLAGS) -o $@ $< $(LDLIBS)

build/flower.frag: $(SHADER) | build
	cp "$<" "$@"

test: all
	SDL_VIDEODRIVER=dummy EGL_PLATFORM=surfaceless ./$(APP) --smoke
	SDL_VIDEODRIVER=dummy EGL_PLATFORM=surfaceless ./$(APP) --stereo --smoke

package: all
	install -Dm755 $(APP) $(STAGE)/usr/lib/artex-sndstation/artex-viewer
	install -Dm644 build/flower.frag $(STAGE)/usr/lib/artex-sndstation/flower.frag
	install -Dm644 app.json $(STAGE)/usr/share/sndstation/apps/artex-flower.json
	install -Dm644 ../../packages/artex-shaders/LICENSE $(STAGE)/usr/share/doc/artex-sndstation/copyright
	install -Dm644 README.md $(STAGE)/usr/share/doc/artex-sndstation/README.md
	mkdir -p $(STAGE)/DEBIAN
	printf 'Package: artex-sndstation\nVersion: %s\nArchitecture: %s\nMaintainer: CODAME ART + TECH\nDepends: libsdl2-2.0-0, libegl1, libegl-mesa0, libgles2\nDescription: ARTEX Procedural Flower viewer for sndstation\n' "$(VERSION)" "$$(dpkg --print-architecture)" > $(STAGE)/DEBIAN/control
	dpkg-deb --root-owner-group --build $(STAGE) build

clean:
	rm -rf build
