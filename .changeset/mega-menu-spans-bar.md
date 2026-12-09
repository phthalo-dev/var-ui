---
'@var-ui/core': patch
'@var-ui/react': patch
---

`TopNav.MegaMenu`'s panel spans the whole bar again, directly below it, at every width. It is anchored to the `TopNav` root with CSS anchor positioning. Before, it was positioned off the scrolling start zone, so it started after the heading, stopped short of the bar's end, and its featured card spilled off narrow screens. The start zone also keeps scrolling while a panel is open. The bar's anchor name is the new `anchor` var: React `TopNav` gives each bar its own.
