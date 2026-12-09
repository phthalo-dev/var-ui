---
'@var-ui/react': patch
---

`Avatar` loads a new `src` after an earlier one failed. Before, the initials stayed for good once any image had failed, for example after a user uploaded a new photo or when a list reused the avatar for another person.
