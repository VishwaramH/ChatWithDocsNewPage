---
description: Run the full backend + frontend verification suite (pytest, tsc, vitest, build) and report pass/fail
---

Run the complete verification pass for this repo before considering any change done. Do all of the following, in order, and report a clear pass/fail summary at the end (don't just say "done" — show the actual test counts and any failures):

1. **Backend tests**: from `backend/`, run `pytest -v` using a Python environment with `backend/requirements.txt` installed. If no venv exists yet, create one first. On Windows, if `pip install` fails with `WinError 206` (path too long) on `torch`, recreate the venv at a short path like `C:\ragvenv` instead of inside this project folder, and run pytest through that interpreter from the `backend` directory.
2. **Frontend type-check**: from `frontend/`, run `npx tsc --noEmit`. Zero output means success.
3. **Frontend tests**: from `frontend/`, run `npx vitest run`.
4. **Frontend build**: from `frontend/`, run `npm run build`. Delete `.next` afterward — it shouldn't be committed.

If anything fails, fix the root cause and re-run only the failed step (not the whole suite) until it passes, then do one final full pass. Don't report success unless all four steps actually ran and passed — don't infer success from the code "looking right."

Clean up any throwaway venvs, `.next`, `__pycache__`, or `.pytest_cache` directories created during verification before finishing.
