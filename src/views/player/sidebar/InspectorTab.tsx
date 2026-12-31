import Box from '@mui/material/Box';
import { useTranslation } from 'react-i18next';

import ShowEndingAccordion from '~/features/collective-rth/ShowEndingAccordion';

import { Accordion, AccordionDetails, AccordionSummary } from './Accordion';
import CueSheetAccordion from './CueSheetAccordion';
import MetadataSection from './MetadataSection';
import PlayheadSection from './PlayheadSection';
import PyroCuesAccordion from './PyroCuesAccordion';
import SelectedDroneAccordions from './SelectedDroneAccordions';

/**
 * The inspector tab of the player sidebar.
 */
const InspectorTab = () => {
  const { t } = useTranslation();

  return (
    <Box>
      <PlayheadSection />

      <Accordion defaultExpanded>
        <AccordionSummary>{t('inspector.metadata.summary')}</AccordionSummary>
        <AccordionDetails>
          <MetadataSection />
        </AccordionDetails>
      </Accordion>

      <ShowEndingAccordion />
      <CueSheetAccordion />
      <PyroCuesAccordion />
      <SelectedDroneAccordions />
    </Box>
  );
};

export default InspectorTab;
