// Fixture for client/test/dbgLibThreads.test.ts: two threads, each connecting
// to the debugger on its own.

PROCEDURE Main()

   LOCAL pThread

   pThread := hb_threadStart( @Worker() )
   hb_threadJoin( pThread )

RETURN

STATIC PROCEDURE Worker()

   LOCAL n := 0

   n := n + 1

RETURN
