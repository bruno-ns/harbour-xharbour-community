// Fixture for client/test/dbgLibReconnect.test.ts: a program built with the
// debugger that runs while no editor is listening.

PROCEDURE Main( cWaitForFile )

   LOCAL i, n := 0
   LOCAL nStart := Seconds()

   IF Empty( cWaitForFile )
      FOR i := 1 TO 5000
         n := n + 1
         n := n + 1
      NEXT
   ELSE
      DO WHILE ! File( cWaitForFile ) .AND. Seconds() - nStart < 30
         n := n + 1
      ENDDO
   ENDIF

RETURN
