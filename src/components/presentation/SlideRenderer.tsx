import React from 'react';
import {
  Slide01Cover,
  Slide02Problem,
  Slide03Solution,
  Slide04JourneyStateMachine,
  Slide05VoiceMultilingual,
  Slide06VerificationMemory,
  Slide07DemoBooking,
  Slide08DemoReschedule,
  Slide09ProductShowcase,
  Slide10DemoPostArrival,
  type SlideRenderProps,
} from './SlidesPartOne';
import {
  Slide11Architecture,
  Slide12DevConsole,
  Slide13Database,
  Slide14SafetyHandoff,
  Slide15SupervisorDashboard,
  Slide16KnowledgeGrounding,
  Slide17Evaluation,
  Slide18Differentiation,
  Slide19Roadmap,
  Slide20Closing,
} from './SlidesPartTwo';

const SLIDE_COMPONENTS: Record<string, React.ComponentType<SlideRenderProps>> = {
  '01': Slide01Cover,
  '02': Slide02Problem,
  '03': Slide03Solution,
  '04': Slide04JourneyStateMachine,
  '05': Slide05VoiceMultilingual,
  '06': Slide06VerificationMemory,
  '07': Slide07DemoBooking,
  '08': Slide08DemoReschedule,
  '09': Slide09ProductShowcase,
  '10': Slide10DemoPostArrival,
  '11': Slide11Architecture,
  '12': Slide12DevConsole,
  '13': Slide13Database,
  '14': Slide14SafetyHandoff,
  '15': Slide15SupervisorDashboard,
  '16': Slide16KnowledgeGrounding,
  '17': Slide17Evaluation,
  '18': Slide18Differentiation,
  '19': Slide19Roadmap,
  '20': Slide20Closing,
};

export function SlideRenderer(props: SlideRenderProps) {
  const Component = SLIDE_COMPONENTS[props.slide.number] || Slide01Cover;
  return <Component {...props} />;
}
