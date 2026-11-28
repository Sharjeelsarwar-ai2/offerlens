import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import type { AgentEvent } from '../ai/activity';

/**
 * The live agent activity, shared between the page running the work
 * and the rail in the app shell. A page publishes its trail snapshots
 * as its run progresses; the rail renders them. Navigating to another
 * page resets the rail to the idle plan — the trail belongs to the
 * run on the page you are looking at.
 */
interface AgentActivityValue {
  /** Null = no run in progress on this page; the rail shows the idle plan. */
  events: AgentEvent[] | null;
  publish: (events: AgentEvent[]) => void;
  reset: () => void;
}

const AgentActivityContext = createContext<AgentActivityValue | null>(null);

export function AgentActivityProvider({ children }: { children: ReactNode }) {
  const [events, setEvents] = useState<AgentEvent[] | null>(null);
  const location = useLocation();

  useEffect(() => {
    setEvents(null);
  }, [location.pathname]);

  return (
    <AgentActivityContext.Provider value={{ events, publish: setEvents, reset: () => setEvents(null) }}>
      {children}
    </AgentActivityContext.Provider>
  );
}

export function useAgentActivity(): AgentActivityValue {
  const ctx = useContext(AgentActivityContext);
  if (!ctx) throw new Error('useAgentActivity must be used inside AgentActivityProvider');
  return ctx;
}
