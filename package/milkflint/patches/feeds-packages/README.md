# Feed package patches (applied into feeds/ after scripts/feeds update)

Copy into the live feeds tree before building:

```sh
mkdir -p feeds/packages/net/sqm-scripts/patches
cp package/milkflint/patches/feeds-packages/sqm-scripts/*.patch \
   feeds/packages/net/sqm-scripts/patches/
```
