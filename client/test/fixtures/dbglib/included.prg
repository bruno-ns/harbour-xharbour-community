// Fixture for client/test/dbgLibStack.test.ts: a function body that pulls in
// executable lines with #include.
PROCEDURE WithInclude()
   LOCAL nBefore := 1
#include "body.inc"
   nBefore := nBefore + 1
RETURN
