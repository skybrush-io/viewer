import { useCallback, useEffect } from 'react';
import { connect } from 'react-redux';

import { loadShowFromLocalFile } from '~/features/show/actions';
import { getElectronBridge } from '~/window';

const extractFileFromEvent = (event: DragEvent) => {
  if (!event.dataTransfer) {
    return undefined;
  }

  const { files, items } = event.dataTransfer;
  let file;

  if (items && items.length === 1 && items[0].kind === 'file') {
    file = items[0].getAsFile();
  } else if (files && files.length === 1) {
    file = files[0];
  }

  if (!file?.name.toLowerCase().endsWith('.skyc')) {
    return undefined;
  }

  return getElectronBridge()?.getPathForFile(file);
};

const onFileDragging = (event: DragEvent) => {
  // Prevent the default behaviour of the browser
  event.preventDefault();
};

type DragDropHandlerProps = {
  readonly onFileDropped: (filename: string) => void;
};

const DragDropHandler = ({ onFileDropped }: DragDropHandlerProps) => {
  const handleDrop = useCallback(
    (event: DragEvent) => {
      event.preventDefault();
      const filename = extractFileFromEvent(event);
      if (filename) {
        onFileDropped(filename);
      }
    },
    [onFileDropped]
  );

  useEffect(() => {
    const target = document;

    target.addEventListener('dragover', onFileDragging);
    target.addEventListener('drop', handleDrop);
    return () => {
      target.removeEventListener('dragover', onFileDragging);
      target.removeEventListener('drop', handleDrop);
    };
  }, [handleDrop]);
  return null;
};

export default connect(
  // mapStateToProps
  null,
  // mapDispatchToProps
  {
    onFileDropped: loadShowFromLocalFile,
  }
)(DragDropHandler);
