# Exercise library

`build.py` merges two sources into the app's exercise files:

- `free-exercise-db.json`: exercise data from https://github.com/yuhonas/free-exercise-db,
  released into the public domain (Unlicense). Its photos are not used, because
  their ownership is unclear.
- `extra.txt`: exercises written for this project.

Run `python3 build.py <output folder>`.
