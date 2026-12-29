# Food list

`build.py` turns two public domain USDA datasets into the app's food list.

- **Standard Reference, Release 28:** `FOOD_DES.txt` and `ABBREV.txt`, taken from
  the npm package `fda-nutrient-database` 1.0.2. Includes serving weights.
- **Food survey dishes (FNDDS), October 2024:** the "Survey Foods" JSON file from
  https://fdc.nal.usda.gov/download-datasets. Includes USDA's typical serving.

`common.txt` is the short list of everyday foods shown first, with plain names
and usual servings. Baby food and formula are left out.

USDA publishes this data as public domain (CC0) and asks to be credited:
U.S. Department of Agriculture, Agricultural Research Service, FoodData Central.
