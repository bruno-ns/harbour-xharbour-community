// Fixture for client/test/dbgLibStack.test.ts: stepping out of a function that
// calls one which leaves through a BREAK.
PROCEDURE StepOut()
   LOCAL nStep := 1
   nStep := 2
   BEGIN SEQUENCE
      Leave()
   RECOVER
      nStep := 3
   END SEQUENCE
   nStep := 4
RETURN

STATIC PROCEDURE Leave()
   BREAK
RETURN
