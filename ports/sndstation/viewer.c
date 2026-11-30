#define _POSIX_C_SOURCE 200809L

#include <EGL/egl.h>
#include <EGL/eglext.h>
#include <GLES2/gl2.h>
#include <SDL.h>
#include <fcntl.h>
#include <linux/input.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

enum { width = 240, height = 180, eye_width = 400, eye_height = 300 };

typedef struct {
    EGLDisplay display;
    EGLSurface surface;
    EGLContext context;
    GLuint program;
    GLint time, openness;
} Shader;

static GLuint compile(GLenum stage, const char *source) {
    GLuint shader = glCreateShader(stage);
    glShaderSource(shader, 1, &source, NULL);
    glCompileShader(shader);
    GLint ok;
    glGetShaderiv(shader, GL_COMPILE_STATUS, &ok);
    if (ok)
        return shader;
    char log[1024] = {0};
    glGetShaderInfoLog(shader, sizeof(log), NULL, log);
    fprintf(stderr, "ARTEX shader: %s\n", log);
    glDeleteShader(shader);
    return 0;
}

static int setup_shader(Shader *shader, const char *fragment) {
    shader->display = eglGetPlatformDisplay(EGL_PLATFORM_SURFACELESS_MESA, EGL_DEFAULT_DISPLAY, NULL);
    if (shader->display == EGL_NO_DISPLAY || !eglInitialize(shader->display, NULL, NULL)
        || !eglBindAPI(EGL_OPENGL_ES_API))
        return 0;
    const EGLint config_attrs[] = {
        EGL_SURFACE_TYPE, EGL_PBUFFER_BIT, EGL_RENDERABLE_TYPE, EGL_OPENGL_ES2_BIT,
        EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_ALPHA_SIZE, 8, EGL_NONE
    };
    EGLConfig config;
    EGLint count;
    if (!eglChooseConfig(shader->display, config_attrs, &config, 1, &count) || !count)
        return 0;
    const EGLint surface_attrs[] = {EGL_WIDTH, width, EGL_HEIGHT, height, EGL_NONE};
    const EGLint context_attrs[] = {EGL_CONTEXT_CLIENT_VERSION, 2, EGL_NONE};
    shader->surface = eglCreatePbufferSurface(shader->display, config, surface_attrs);
    shader->context = eglCreateContext(shader->display, config, EGL_NO_CONTEXT, context_attrs);
    if (shader->surface == EGL_NO_SURFACE || shader->context == EGL_NO_CONTEXT
        || !eglMakeCurrent(shader->display, shader->surface, shader->surface, shader->context))
        return 0;

    GLuint vertex = compile(GL_VERTEX_SHADER, "attribute vec2 position; void main(){gl_Position=vec4(position,0.0,1.0);}");
    GLuint pixel = compile(GL_FRAGMENT_SHADER, fragment);
    if (!vertex || !pixel) {
        glDeleteShader(vertex);
        glDeleteShader(pixel);
        return 0;
    }
    shader->program = glCreateProgram();
    glAttachShader(shader->program, vertex);
    glAttachShader(shader->program, pixel);
    glBindAttribLocation(shader->program, 0, "position");
    glLinkProgram(shader->program);
    glDeleteShader(vertex);
    glDeleteShader(pixel);
    GLint linked;
    glGetProgramiv(shader->program, GL_LINK_STATUS, &linked);
    if (!linked) {
        char log[1024] = {0};
        glGetProgramInfoLog(shader->program, sizeof(log), NULL, log);
        fprintf(stderr, "ARTEX shader link: %s\n", log);
        return 0;
    }
    glUseProgram(shader->program);
    glUniform2f(glGetUniformLocation(shader->program, "uResolution"), width, height);
    glUniform1f(glGetUniformLocation(shader->program, "uEffectParam1"), 1.0f);
    glUniform1f(glGetUniformLocation(shader->program, "uEffectParam2"), 1.0f);
    glUniform1f(glGetUniformLocation(shader->program, "uEffectParam3"), 1.0f);
    shader->time = glGetUniformLocation(shader->program, "uTime");
    shader->openness = glGetUniformLocation(shader->program, "u_openness");
    glViewport(0, 0, width, height);
    return 1;
}

static void close_shader(const Shader *shader) {
    if (shader->display == EGL_NO_DISPLAY)
        return;
    if (shader->program)
        glDeleteProgram(shader->program);
    eglMakeCurrent(shader->display, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
    if (shader->context != EGL_NO_CONTEXT)
        eglDestroyContext(shader->display, shader->context);
    if (shader->surface != EGL_NO_SURFACE)
        eglDestroySurface(shader->display, shader->surface);
    eglTerminate(shader->display);
}

static char *read_fragment(void) {
    char *base = SDL_GetBasePath();
    if (!base)
        return NULL;
    char *path = malloc(strlen(base) + sizeof("flower.frag"));
    if (path)
        sprintf(path, "%sflower.frag", base);
    SDL_free(base);
    size_t length;
    char *source = path ? SDL_LoadFile(path, &length) : NULL;
    if (!source)
        fprintf(stderr, "ARTEX shader file: %s\n", SDL_GetError());
    free(path);
    return source;
}

static int draw_frame(const Shader *shader, SDL_Renderer *renderer, SDL_Texture *texture,
                      float time, float openness, int stereo) {
    static const GLfloat quad[] = {-1, -1, 1, -1, -1, 1, 1, 1};
    unsigned char pixels[width * height * 4];
    glUniform1f(shader->time, time);
    glUniform1f(shader->openness, openness);
    glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, 0, quad);
    glEnableVertexAttribArray(0);
    glDrawArrays(GL_TRIANGLE_STRIP, 0, 4);
    glReadPixels(0, 0, width, height, GL_RGBA, GL_UNSIGNED_BYTE, pixels);
    if (glGetError() != GL_NO_ERROR || SDL_UpdateTexture(texture, NULL, pixels, width * 4) < 0)
        return -1;

    SDL_SetRenderDrawColor(renderer, 8, 12, 20, 255);
    SDL_RenderClear(renderer);
    if (!stereo)
        return SDL_RenderCopyEx(renderer, texture, NULL, NULL, 0, NULL, SDL_FLIP_VERTICAL);

    for (int eye = 0; eye < 2; ++eye) {
        const int x = eye * eye_width;
        const SDL_Rect frame = {x + 16, 12, eye_width - 32, eye_height - 24};
        const SDL_Rect piece = {frame.x + (eye == 0 ? 6 : -6), frame.y, frame.w, frame.h};
        if (SDL_RenderCopyEx(renderer, texture, NULL, &piece, 0, NULL, SDL_FLIP_VERTICAL) < 0)
            return -1;
        SDL_SetRenderDrawColor(renderer, 103, 124, 143, 255);
        SDL_RenderDrawRect(renderer, &frame);
    }
    return 0;
}

static int smoke_frame(SDL_Renderer *renderer, int stereo) {
    uint32_t pixels[2 * eye_width * eye_height];
    const int rows = stereo ? eye_height : 2 * eye_height;
    /* Read one central strip in mono and the whole two-eye canvas in stereo. */
    const SDL_Rect sample = {0, stereo ? 0 : rows / 4, 2 * eye_width, eye_height};
    if (SDL_RenderReadPixels(renderer, &sample, SDL_PIXELFORMAT_RGBA32, pixels, sample.w * 4) < 0)
        return 0;
    int varied = 0, disparity = 0;
    for (int row = 24; row < eye_height - 24; ++row) {
        const uint32_t *line = pixels + row * sample.w;
        for (int x = 30; x < eye_width - 30; ++x) {
            varied += line[x] != line[x + 1];
            disparity += line[x] != line[x + eye_width];
        }
    }
    return varied > 1000 && (!stereo || disparity > 1000);
}

static void adjust(float *openness, float step) {
    *openness = SDL_clamp(*openness + step, 0.05f, 1.0f);
}

static int headset_keys(int fd, float *openness) {
    if (fd < 0)
        return 0;
    struct input_event event;
    while (read(fd, &event, sizeof(event)) == sizeof(event)) {
        if (event.type != EV_KEY || event.value != 1)
            continue;
        if (event.code == KEY_POWER)
            return 1;
        if (event.code == KEY_VOLUMEUP)
            adjust(openness, 0.10f);
        if (event.code == KEY_VOLUMEDOWN)
            adjust(openness, -0.10f);
    }
    return 0;
}

int main(int argc, char **argv) {
    int stereo = 0, smoke = 0;
    for (int i = 1; i < argc; ++i) {
        if (!strcmp(argv[i], "--stereo"))
            stereo = 1;
        else if (!strcmp(argv[i], "--smoke"))
            smoke = 1;
        else {
            fprintf(stderr, "usage: %s [--stereo] [--smoke]\n", argv[0]);
            return 2;
        }
    }
    if (SDL_Init(SDL_INIT_VIDEO | SDL_INIT_GAMECONTROLLER) < 0) {
        fprintf(stderr, "ARTEX SDL: %s\n", SDL_GetError());
        return 1;
    }

    const int canvas_w = 2 * eye_width, canvas_h = stereo ? eye_height : 2 * eye_height;
    SDL_SetHint(SDL_HINT_RENDER_SCALE_QUALITY, "linear");
    SDL_SetHint(SDL_HINT_FRAMEBUFFER_ACCELERATION, "0");
    SDL_Window *window = SDL_CreateWindow("ARTEX · Procedural Flower", SDL_WINDOWPOS_CENTERED,
        SDL_WINDOWPOS_CENTERED, canvas_w, canvas_h,
        smoke ? SDL_WINDOW_HIDDEN : SDL_WINDOW_RESIZABLE);
    SDL_Renderer *renderer = window ? SDL_CreateRenderer(window, -1, SDL_RENDERER_SOFTWARE) : NULL;
    SDL_Texture *texture = renderer ? SDL_CreateTexture(renderer, SDL_PIXELFORMAT_RGBA32,
        SDL_TEXTUREACCESS_STREAMING, width, height) : NULL;
    char *fragment = read_fragment();
    Shader shader = {EGL_NO_DISPLAY, EGL_NO_SURFACE, EGL_NO_CONTEXT, 0, -1, -1};
    SDL_GameController *controller = NULL;
    int pon = -1, gpio = -1, result = 1;
    if (!texture || !fragment || SDL_RenderSetLogicalSize(renderer, canvas_w, canvas_h) < 0) {
        fprintf(stderr, "ARTEX display: %s\n", SDL_GetError());
        goto done;
    }
    if (!setup_shader(&shader, fragment)) {
        fprintf(stderr, "ARTEX Mesa EGL setup failed (0x%x)\n", eglGetError());
        goto done;
    }

    if (smoke) {
        if (draw_frame(&shader, renderer, texture, 1.0f, 0.65f, stereo) == 0
            && smoke_frame(renderer, stereo)) {
            printf("ARTEX shader rendered a %s frame\n", stereo ? "side-by-side stereo" : "mono");
            result = 0;
        } else {
            fprintf(stderr, "ARTEX frame smoke test failed\n");
        }
        goto done;
    }

    pon = open("/dev/input/pacific-pon", O_RDONLY | O_NONBLOCK | O_CLOEXEC);
    gpio = open("/dev/input/pacific-gpio", O_RDONLY | O_NONBLOCK | O_CLOEXEC);
    float openness = 0.65f, time = 0.0f;
    int quit = 0, paused = 0;
    Uint64 previous = SDL_GetTicks64();
    while (!quit) {
        SDL_Event event;
        while (SDL_PollEvent(&event)) {
            if (event.type == SDL_QUIT)
                quit = 1;
            if (event.type == SDL_CONTROLLERDEVICEADDED && !controller)
                controller = SDL_GameControllerOpen(event.cdevice.which);
            if (event.type == SDL_CONTROLLERDEVICEREMOVED && controller
                && event.cdevice.which == SDL_JoystickInstanceID(SDL_GameControllerGetJoystick(controller))) {
                SDL_GameControllerClose(controller);
                controller = NULL;
            }
            if (event.type == SDL_KEYDOWN && !event.key.repeat) {
                switch (event.key.keysym.sym) {
                    case SDLK_ESCAPE: case SDLK_BACKSPACE: quit = 1; break;
                    case SDLK_SPACE: case SDLK_RETURN: paused = !paused; break;
                    case SDLK_UP: adjust(&openness, 0.10f); break;
                    case SDLK_DOWN: adjust(&openness, -0.10f); break;
                }
            }
            if (event.type == SDL_CONTROLLERBUTTONDOWN) {
                switch (event.cbutton.button) {
                    case SDL_CONTROLLER_BUTTON_B: case SDL_CONTROLLER_BUTTON_BACK: quit = 1; break;
                    case SDL_CONTROLLER_BUTTON_A: paused = !paused; break;
                    case SDL_CONTROLLER_BUTTON_DPAD_UP: adjust(&openness, 0.10f); break;
                    case SDL_CONTROLLER_BUTTON_DPAD_DOWN: adjust(&openness, -0.10f); break;
                }
            }
        }
        if (quit || headset_keys(pon, &openness) || headset_keys(gpio, &openness))
            break;

        const Uint64 now = SDL_GetTicks64();
        if (!paused)
            time += (float)(now - previous) / 1000.0f;
        previous = now;
        if (draw_frame(&shader, renderer, texture, time, openness, stereo) < 0) {
            fprintf(stderr, "ARTEX display frame failed: %s\n", SDL_GetError());
            goto done;
        }
        SDL_RenderPresent(renderer);
        const Uint64 elapsed = SDL_GetTicks64() - now;
        if (elapsed < 50)
            SDL_Delay((Uint32)(50 - elapsed));
    }
    result = 0;

done:
    if (gpio >= 0) close(gpio);
    if (pon >= 0) close(pon);
    if (controller) SDL_GameControllerClose(controller);
    close_shader(&shader);
    SDL_free(fragment);
    SDL_DestroyTexture(texture);
    SDL_DestroyRenderer(renderer);
    SDL_DestroyWindow(window);
    SDL_Quit();
    return result;
}
