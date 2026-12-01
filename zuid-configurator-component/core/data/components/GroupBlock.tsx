import React from 'react';
import ConfiguratorGroup, { type ConfiguratorGroupProps } from './ConfiguratorGroup';
import type { WorkerGroup } from '../useConfiguratorData';

export type GroupBlockProps = Omit<ConfiguratorGroupProps, 'group'> & {
	group: WorkerGroup;
	className?: string;
};

/** Shared option-group wrapper for stack and scroll preview shells. */
export default function GroupBlock({ group, className = '', ...rest }: GroupBlockProps) {
	return (
		<div className={className} data-group-anchor={group.id} data-preview-group={group.id}>
			<ConfiguratorGroup group={group} {...rest} />
		</div>
	);
}
