import React, { useEffect, useState } from 'react';
import { App } from '../../desktop/src/App';
import { supabase } from '../../desktop/src/supabaseClient';
import { LandingPage } from './LandingPage';

export const WebRoot: React.FC = () => {
  const [enteredApp, setEnteredApp] = useState(() =>
    new URLSearchParams(window.location.search).has('invite')
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        setEnteredApp(true);
      }
    }).catch(() => {});
  }, []);

  if (!enteredApp) {
    return <LandingPage onGetStarted={() => setEnteredApp(true)} />;
  }

  return <App />;
};
