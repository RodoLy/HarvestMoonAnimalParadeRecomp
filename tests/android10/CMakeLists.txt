# The game's stand-in (standin.cpp) with SDL and the two pieces of the runtime that are different on Android 10.
#   RUNTIME: WiiCompiled's runtime folder (or only the files of runtime-android-10.patch)
#   SDL_SOURCE: SDL's source, of the version aurora uses
cmake_minimum_required(VERSION 3.22)
project(standin C CXX)
set(CMAKE_CXX_STANDARD 20)
set(SDL_SHARED OFF)
set(SDL_STATIC ON)
set(SDL_TEST_LIBRARY OFF)
add_subdirectory("${SDL_SOURCE}" sdl EXCLUDE_FROM_ALL)
add_library(main SHARED standin.cpp
    "${RUNTIME}/src/platform/shared_memory.cpp"
    "${RUNTIME}/src/platform/android_wait_clock.cpp")
target_include_directories(main PRIVATE "${RUNTIME}/include")
target_link_libraries(main PRIVATE SDL3::SDL3-static android log)
# As the game is linked (runtime/cmake/PublicProducts.cmake).
target_link_options(main PRIVATE "LINKER:--wrap=pthread_cond_timedwait")
