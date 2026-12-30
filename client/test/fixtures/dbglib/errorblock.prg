// Fixture for client/test/dbgLibErrorBlock.test.ts: error blocks of the
// application that call the one they replaced.

PROCEDURE Main()
   LOCAL bPrevious, n
   LOCAL cSeen := ""

   bPrevious := ErrorBlock( {| e | Handle( e, bPrevious, .T., @cSeen ) } )
   BEGIN SEQUENCE
      n++
   RECOVER
      cSeen += "recovered "
   END SEQUENCE

   ErrorBlock( {| e | Handle( e, bPrevious, .T., @cSeen ) } )
   bPrevious := ErrorBlock()
   ErrorBlock( {| e | Handle( e, bPrevious, .F., @cSeen ) } )
   BEGIN SEQUENCE
      n++
   RECOVER
      cSeen += "recovered "
   END SEQUENCE

   hb_MemoWrit( "seen.txt", cSeen )

RETURN

STATIC FUNCTION Handle( e, bPrevious, lBreak, cSeen )

   cSeen += iif( lBreak, "break ", "chain " )
   IF lBreak
      BREAK
   ENDIF

RETURN Eval( bPrevious, e )
