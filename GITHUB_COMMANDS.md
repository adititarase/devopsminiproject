# GitHub Commands for DevOps Mini Project

Use these commands from the project root.

## Common Commands

```bash
git status
git add .
git commit -m "DevOps project update"
git push origin main
git pull origin main
git branch
git checkout -b feature-name
git checkout main
```

## Recommended Flow

1. Check what changed:

```bash
git status
```

2. Add files:

```bash
git add .
```

3. Save a commit:

```bash
git commit -m "DevOps mini project update"
```

4. Send to GitHub:

```bash
git push origin main
```

## Notes

- If this is a new repo, first run `git init`.
- If `origin` is not set, add your GitHub remote with `git remote add origin <repo-url>`.
- If you create a new branch, push it with `git push -u origin feature-name`.